using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using XuanBaoAI.Api.Services;

namespace XuanBaoAI.Api.Controllers
{
    [ApiController]
    [Route("api/history")]
    public class ChatHistoryController : ControllerBase
    {
        private readonly ChatHistoryService _historyService;

        public ChatHistoryController(
            ChatHistoryService historyService)
        {
            _historyService = historyService;
        }

        // 获取所有聊天会话
        [HttpGet("sessions")]
        public IActionResult GetSessions()
        {
            return Ok(_historyService.GetSessions());
        }

        // 创建新会话
        [HttpPost("sessions")]
        public IActionResult CreateSession(
            [FromBody] CreateSessionRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Title) ||
                string.IsNullOrWhiteSpace(request.Provider) ||
                string.IsNullOrWhiteSpace(request.Model))
            {
                return BadRequest("会话参数不能为空");
            }

            var id = _historyService.CreateSession(
                request.Title,
                request.Provider,
                request.Model);

            return Ok(new
            {
                success = true,
                sessionId = id
            });
        }

        // 获取会话消息
        [HttpGet("sessions/{id}/messages")]
        public IActionResult GetMessages(string id)
        {
            return Ok(_historyService.GetMessages(id));
        }

        // 保存消息
        [HttpPost("sessions/{id}/messages")]
        public IActionResult SaveMessage(
            string id,
            [FromBody] SaveMessageRequest request)
        {
            if (request.Role != "user" &&
                request.Role != "assistant")
            {
                return BadRequest("无效的消息角色");
            }

            if (string.IsNullOrWhiteSpace(request.Content))
            {
                return BadRequest("消息不能为空");
            }

            try
            {
                _historyService.SaveMessage(
                    id,
                    request.Role,
                    request.Content);

                return Ok(new { success = true });
            }
            catch (SqliteException ex)
                when (ex.SqliteErrorCode == 19)
            {
                return NotFound(new
                {
                    success = false,
                    error = "会话不存在"
                });
            }
        }
        // 更新会话标题
        [HttpPut("sessions/{id}/title")]
        public IActionResult UpdateTitle(
            string id,
            [FromBody] UpdateSessionTitleRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Title))
            {
                return BadRequest(new
                {
                    success = false,
                    error = "标题不能为空"
                });
            }

            if (request.Title.Length > 100)
            {
                return BadRequest(new
                {
                    success = false,
                    error = "标题不能超过100个字符"
                });
            }

            var updated = _historyService.UpdateSessionTitle(
                id,
                request.Title);

            if (!updated)
            {
                return NotFound(new
                {
                    success = false,
                    error = "会话不存在"
                });
            }

            return Ok(new
            {
                success = true,
                title = request.Title.Trim()
            });
        }
        // 删除会话
        [HttpDelete("sessions/{id}")]
        public IActionResult DeleteSession(string id)
        {
            var deleted = _historyService.DeleteSession(id);

            if (!deleted)
                return NotFound();

            return Ok(new { success = true });
        }
    }

    public class CreateSessionRequest
    {
        public string Title { get; set; } = "";
        public string Provider { get; set; } = "";
        public string Model { get; set; } = "";
    }

    public class SaveMessageRequest
    {
        public string Role { get; set; } = "";
        public string Content { get; set; } = "";
    }
    public class UpdateSessionTitleRequest
    {
        public string Title { get; set; } = "";
    }
}