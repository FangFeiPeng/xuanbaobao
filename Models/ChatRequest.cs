namespace XuanBaoAI.Api.Models
{
    public class ChatRequest
    {
        public string? Provider { get; set; }

        public string? Model { get; set; }

        public List<ChatMessage> Messages { get; set; } = new();
    }
}