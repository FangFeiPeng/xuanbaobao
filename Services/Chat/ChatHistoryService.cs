using Microsoft.Data.Sqlite;

namespace XuanBaoAI.Api.Services.Chat
{
    public class ChatHistoryService
    {
        private readonly string _connectionString;

        public ChatHistoryService(
            IWebHostEnvironment environment)
        {
            var dataDirectory = Path.Combine(
                environment.ContentRootPath,
                "Data");

            Directory.CreateDirectory(dataDirectory);

            var databasePath = Path.Combine(
                dataDirectory,
                "XuanBaoAI.db");

            var builder = new SqliteConnectionStringBuilder
            {
                DataSource = databasePath,
                ForeignKeys = true
            };

            _connectionString = builder.ToString();
        }

        // 初始化数据库
        public void InitializeDatabase()
        {
            using var connection =
                new SqliteConnection(_connectionString);

            connection.Open();

            using var command = connection.CreateCommand();
            command.CommandText = """
        CREATE TABLE IF NOT EXISTS ChatSessions
        (
            Id TEXT PRIMARY KEY,
            Title TEXT NOT NULL,
            Provider TEXT NOT NULL,
            Model TEXT NOT NULL,
            CreatedAt TEXT NOT NULL,
            UpdatedAt TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ChatMessages
        (
            Id INTEGER PRIMARY KEY AUTOINCREMENT,
            SessionId TEXT NOT NULL,
            Role TEXT NOT NULL
                CHECK(Role IN ('user', 'assistant')),
            Content TEXT NOT NULL,
            CreatedAt TEXT NOT NULL,

            FOREIGN KEY(SessionId)
            REFERENCES ChatSessions(Id)
            ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS
            IX_ChatMessages_SessionId
        ON ChatMessages(SessionId, Id);
        """;

            command.ExecuteNonQuery();

            // Check whether Status column exists
            using var checkCommand = connection.CreateCommand();

            checkCommand.CommandText =
                "PRAGMA table_info(ChatMessages);";

            bool hasStatus = false;

            using (var reader = checkCommand.ExecuteReader())
            {
                while (reader.Read())
                {
                    if (reader.GetString(1) == "Status")
                    {
                        hasStatus = true;
                        break;
                    }
                }
            }

            if (!hasStatus)
            {
                using var alterCommand = connection.CreateCommand();

                alterCommand.CommandText = """
        ALTER TABLE ChatMessages
        ADD COLUMN Status TEXT NOT NULL
        DEFAULT 'Completed';
        """;

                alterCommand.ExecuteNonQuery();
            }


            // 检查旧数据库是否已有 UpdatedAt
            command.CommandText = "PRAGMA table_info(ChatSessions);";

            bool hasUpdatedAt = false;

            using (var reader = command.ExecuteReader())
            {
                while (reader.Read())
                {
                    if (reader.GetString(1) == "UpdatedAt")
                    {
                        hasUpdatedAt = true;
                        break;
                    }
                }
            }

            // 自动升级旧数据库
            if (!hasUpdatedAt)
            {
                command.CommandText = """
                    ALTER TABLE ChatSessions
                    ADD COLUMN UpdatedAt TEXT NOT NULL DEFAULT '';
                    """;

                command.ExecuteNonQuery();

                command.CommandText = """
                    UPDATE ChatSessions
                    SET UpdatedAt = CreatedAt
                    WHERE UpdatedAt = '';
                    """;

                command.ExecuteNonQuery();
            }

            command.CommandText = """
                CREATE INDEX IF NOT EXISTS
                    IX_ChatSessions_UpdatedAt
                ON ChatSessions(UpdatedAt DESC);
                """;

            command.ExecuteNonQuery();
        }
        // 创建聊天会话
        public string CreateSession(
            string title,
            string provider,
            string model)
        {
            var sessionId = Guid.NewGuid().ToString();

            var now = DateTime.UtcNow.ToString("O");

            using var connection =
                new SqliteConnection(_connectionString);

            connection.Open();

            using var command = connection.CreateCommand();

            command.CommandText = """
                INSERT INTO ChatSessions
                (
                    Id,
                    Title,
                    Provider,
                    Model,
                    CreatedAt,
                    UpdatedAt
                )
                VALUES
                (
                    $id,
                    $title,
                    $provider,
                    $model,
                    $createdAt,
                    $updatedAt
                );
                """;

            command.Parameters.AddWithValue("$id", sessionId);
            command.Parameters.AddWithValue("$title", title);
            command.Parameters.AddWithValue("$provider", provider);
            command.Parameters.AddWithValue("$model", model);
            command.Parameters.AddWithValue("$createdAt", now);
            command.Parameters.AddWithValue("$updatedAt", now);

            command.ExecuteNonQuery();

            return sessionId;
        }
        // 保存聊天消息
        public long SaveMessage(
            string sessionId,
            string role,
            string content,
            string status = "Completed")
        {
            if (role != "user" && role != "assistant")
            {
                throw new ArgumentException("Invalid message role.");
            }

            if (string.IsNullOrWhiteSpace(content))
            {
                throw new ArgumentException("Message cannot be empty.");
            }

            var allowedStatuses = new[]
            {
        "Pending",
        "Completed",
        "Failed",
        "Cancelled"
    };

            if (!allowedStatuses.Contains(status))
            {
                throw new ArgumentException("Invalid message status.");
            }

            using var connection =
                new SqliteConnection(_connectionString);

            connection.Open();

            using var transaction = connection.BeginTransaction();

            var now = DateTime.UtcNow.ToString("O");

            long messageId;

            using (var command = connection.CreateCommand())
            {
                command.Transaction = transaction;

                command.CommandText = """
            INSERT INTO ChatMessages
            (SessionId, Role, Content, Status, CreatedAt)
            VALUES
            ($sessionId, $role, $content, $status, $createdAt);

            SELECT last_insert_rowid();
            """;

                command.Parameters.AddWithValue("$sessionId", sessionId);
                command.Parameters.AddWithValue("$role", role);
                command.Parameters.AddWithValue("$content", content);
                command.Parameters.AddWithValue("$status", status);
                command.Parameters.AddWithValue("$createdAt", now);

                messageId = Convert.ToInt64(
                    command.ExecuteScalar()
                );
            }

            using (var command = connection.CreateCommand())
            {
                command.Transaction = transaction;

                command.CommandText = """
            UPDATE ChatSessions
            SET UpdatedAt = $updatedAt
            WHERE Id = $sessionId;
            """;

                command.Parameters.AddWithValue("$updatedAt", now);
                command.Parameters.AddWithValue("$sessionId", sessionId);

                command.ExecuteNonQuery();
            }

            transaction.Commit();

            return messageId;
        }

        // 获取所有会话
        public List<object> GetSessions()
        {
            var sessions = new List<object>();

            using var connection =
                new SqliteConnection(_connectionString);

            connection.Open();

            using var command = connection.CreateCommand();

            command.CommandText = """
                SELECT
                    Id,
                    Title,
                    Provider,
                    Model,
                    CreatedAt,
                    UpdatedAt
                FROM ChatSessions
                ORDER BY UpdatedAt DESC, CreatedAt DESC;
                """;

            using var reader = command.ExecuteReader();

            while (reader.Read())
            {
                sessions.Add(new
                {
                    id = reader.GetString(0),
                    title = reader.GetString(1),
                    provider = reader.GetString(2),
                    model = reader.GetString(3),
                    createdAt = reader.GetString(4),
                    updatedAt = reader.GetString(5)
                });
            }

            return sessions;
        }

        // 获取指定会话的消息
        public List<object> GetMessages(string sessionId)
        {
            var messages = new List<object>();

            using var connection =
                new SqliteConnection(_connectionString);

            connection.Open();

            using var command = connection.CreateCommand();

            command.CommandText = """
                SELECT Id, Role, Content, Status, CreatedAt
                FROM ChatMessages
                WHERE SessionId = $sessionId
                ORDER BY Id ASC;
                """;

            command.Parameters.AddWithValue(
                "$sessionId", sessionId);

            using var reader = command.ExecuteReader();

            while (reader.Read())
            {
                messages.Add(new
                {
                    id = reader.GetInt64(0),
                    role = reader.GetString(1),
                    content = reader.GetString(2),
                    status = reader.GetString(3),
                    createdAt = reader.GetString(4)
                });
            }

            return messages;
        }

        // 删除会话
        public bool DeleteSession(string sessionId)
        {
            using var connection =
                new SqliteConnection(_connectionString);

            connection.Open();

            using var command = connection.CreateCommand();

            command.CommandText = """
                DELETE FROM ChatSessions
                WHERE Id = $sessionId
                """;

            command.Parameters.AddWithValue(
                "$sessionId", sessionId);

            return command.ExecuteNonQuery() > 0;
        }
        public bool UpdateSessionTitle(
            string sessionId,
            string title)
        {
            if (string.IsNullOrWhiteSpace(title))
                throw new ArgumentException("标题不能为空");

            using var connection =
                new SqliteConnection(_connectionString);

            connection.Open();

            using var command = connection.CreateCommand();

            command.CommandText = """
                UPDATE ChatSessions
                SET Title = $title
                WHERE Id = $sessionId;
                """;

            command.Parameters.AddWithValue(
                "$title", title.Trim());

            command.Parameters.AddWithValue(
                "$sessionId", sessionId);

            return command.ExecuteNonQuery() > 0;
        }
        public bool UpdateMessageStatus(
        string sessionId,
        long messageId,
        string status)
            {
                var allowedStatuses = new[]
                {
            "Pending",
            "Completed",
            "Failed",
            "Cancelled"
        };

            if (!allowedStatuses.Contains(status))
            {
                throw new ArgumentException("Invalid message status.");
            }

            using var connection =
                new SqliteConnection(_connectionString);

            connection.Open();

            using var command = connection.CreateCommand();

            command.CommandText = """
            UPDATE ChatMessages
            SET Status = $status
            WHERE Id = $messageId
            AND SessionId = $sessionId;
            """;

            command.Parameters.AddWithValue("$status", status);
            command.Parameters.AddWithValue("$messageId", messageId);
            command.Parameters.AddWithValue("$sessionId", sessionId);

            return command.ExecuteNonQuery() > 0;
        }

    }
}