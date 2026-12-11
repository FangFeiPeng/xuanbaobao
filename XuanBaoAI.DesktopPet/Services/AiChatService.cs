using System.IO;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;

namespace XuanBaoAI.DesktopPet.Services;

/// <summary>Uses the same sessions/messages endpoints as the Angular client.</summary>
public sealed class AiChatService : IDisposable
{
    private readonly HttpClient _http = new() { Timeout = TimeSpan.FromSeconds(120) };
    private readonly List<(string Role, string Content)> _messages = new();
    public string BaseUrl { get; set; } = "http://localhost:5055";
    public string? Provider { get; private set; }
    public string? Model { get; private set; }
    public string? SessionId { get; private set; }
    public IReadOnlyList<(string Role, string Content)> Messages => _messages;
    private string Api(string path) => BaseUrl.TrimEnd('/') + path;

    private async Task<JsonDocument> ReadAsync(HttpResponseMessage response, CancellationToken ct)
    {
        using (response)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            if (!response.IsSuccessStatusCode)
                throw new HttpRequestException($"HTTP {(int)response.StatusCode}: {body[..Math.Min(body.Length, 240)]}");
            return JsonDocument.Parse(body);
        }
    }
    public async Task InitializeAsync(CancellationToken ct)
    {
        using var doc = await ReadAsync(await _http.GetAsync(Api("/api/model"), ct), ct);
        var root = doc.RootElement;
        var defaultId = root.GetProperty("defaultProvider").GetString();
        var providers = root.GetProperty("providers").EnumerateArray().ToList();
        var selected = providers.FirstOrDefault(p => p.GetProperty("id").GetString() == defaultId);
        if (selected.ValueKind == JsonValueKind.Undefined && providers.Count > 0) selected = providers[0];
        if (selected.ValueKind == JsonValueKind.Undefined) throw new InvalidDataException("没有可用的 AI 服务商");
        Provider = selected.GetProperty("id").GetString();
        Model = selected.GetProperty("defaultModel").GetString();
        if (string.IsNullOrWhiteSpace(Provider) || string.IsNullOrWhiteSpace(Model))
            throw new InvalidDataException("没有可用的 AI 模型");
        await RefreshLatestAsync(ct);
    }
    public async Task RefreshLatestAsync(CancellationToken ct)
    {
        if (Provider == null || Model == null) throw new InvalidOperationException("请先初始化模型");
        using var sessions = await ReadAsync(await _http.GetAsync(Api("/api/history/sessions"), ct), ct);
        // The API returns sessions ordered by UpdatedAt descending.
        string? found = null;
        foreach (var session in sessions.RootElement.EnumerateArray())
        {
            if (session.GetProperty("provider").GetString() == Provider && session.GetProperty("model").GetString() == Model)
            { found = session.GetProperty("id").GetString(); break; }
        }
        SessionId = found;
        _messages.Clear();
        if (found == null) return;
        using var messages = await ReadAsync(await _http.GetAsync(Api($"/api/history/sessions/{Uri.EscapeDataString(found)}/messages"), ct), ct);
        foreach (var msg in messages.RootElement.EnumerateArray())
        {
            var role = msg.GetProperty("role").GetString();
            var content = msg.GetProperty("content").GetString();
            var status = msg.TryGetProperty("status", out var st) ? st.GetString() : "Completed";
            if ((role == "user" || role == "assistant") && status == "Completed" && !string.IsNullOrWhiteSpace(content))
                _messages.Add((role!, content!));
        }
    }
    private async Task EnsureSessionAsync(string title, CancellationToken ct)
    {
        if (SessionId != null) return;
        using var result = await ReadAsync(await _http.PostAsJsonAsync(Api("/api/history/sessions"),
            new { title = title.Length > 30 ? title[..30] : title, provider = Provider, model = Model }, ct), ct);
        SessionId = result.RootElement.GetProperty("sessionId").GetString()
            ?? throw new InvalidDataException("创建会话没有返回 ID");
    }
    private async Task<long> SaveMessageAsync(string role, string content, string status, CancellationToken ct)
    {
        using var result = await ReadAsync(await _http.PostAsJsonAsync(Api($"/api/history/sessions/{Uri.EscapeDataString(SessionId!)}/messages"),
            new { role, content, status }, ct), ct);
        return result.RootElement.GetProperty("messageId").GetInt64();
    }
    private async Task UpdateStatusAsync(long id, string status)
    {
        using var result = await ReadAsync(await _http.PutAsJsonAsync(Api($"/api/history/sessions/{Uri.EscapeDataString(SessionId!)}/messages/{id}/status"),
            new { status }, CancellationToken.None), CancellationToken.None);
    }
    public async Task<string> AskAsync(string text, CancellationToken ct)
    {
        await EnsureSessionAsync(text, ct);
        // Do not write a completed user message until the AI request succeeds.
        var userId = await SaveMessageAsync("user", text, "Pending", ct);
        try
        {
            var requestMessages = _messages.Select(m => new { role = m.Role, content = m.Content }).ToList();
            requestMessages.Add(new { role = "user", content = text });
            using var answerDoc = await ReadAsync(await _http.PostAsJsonAsync(Api("/api/chat"),
                new { provider = Provider, model = Model, messages = requestMessages }, ct), ct);
            var answer = answerDoc.RootElement.GetProperty("answer").GetString();
            if (string.IsNullOrWhiteSpace(answer)) throw new InvalidDataException("AI 返回空回答");
            await SaveMessageAsync("assistant", answer, "Completed", CancellationToken.None);
            await UpdateStatusAsync(userId, "Completed");
            _messages.Add(("user", text)); _messages.Add(("assistant", answer));
            return answer;
        }
        catch
        {
            try { await UpdateStatusAsync(userId, ct.IsCancellationRequested ? "Cancelled" : "Failed"); }
            catch { /* retain original error; user can inspect server logs */ }
            throw;
        }
    }
    public void Dispose() => _http.Dispose();
}
