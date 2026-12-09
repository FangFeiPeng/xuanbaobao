using XuanBaoAI.Api.Models;

namespace XuanBaoAI.Api.Interfaces
{
    public interface IAIService
    {
        Task<string> ChatAsync(
            string provider,
            string model,
            List<ChatMessage> messages,
            CancellationToken cancellationToken = default);
    }
}