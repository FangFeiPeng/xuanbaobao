using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using XuanBaoAI.Api.Interfaces;
using XuanBaoAI.Api.Models;

namespace XuanBaoAI.Api.Services.AI
{
    public class OpenAICompatibleService : IAIService
    {
        private readonly HttpClient _httpClient;

        private readonly AIProviderConfigService _providerConfigService;

        private readonly ILogger<OpenAICompatibleService> _logger;

        public OpenAICompatibleService(
            HttpClient httpClient,
            AIProviderConfigService providerConfigService,
            ILogger<OpenAICompatibleService> logger)
        {
            _httpClient = httpClient;
            _providerConfigService = providerConfigService;
            _logger = logger;
        }

        public async Task<string> ChatAsync(
            string provider,
            string model,
            List<ChatMessage> messages,
            CancellationToken cancellationToken = default)
        {
            // Resolve provider configuration
            var providerConfig =
                _providerConfigService.ResolveProvider(
                    provider,
                    model);

            var baseUrl = providerConfig.BaseUrl;
            var apiKey = providerConfig.ApiKey;

            // Validate messages
            if (messages == null ||
                messages.Count == 0)
            {
                throw new ArgumentException(
                    "Messages cannot be empty.");
            }

            // Build request body
            var requestBody = new
            {
                model = model,

                messages = messages.Select(m => new
                {
                    role = m.Role,
                    content = m.Content
                }).ToArray(),

                stream = false
            };

            using var request = new HttpRequestMessage(
                HttpMethod.Post,
                $"{baseUrl.TrimEnd('/')}/chat/completions");

            request.Headers.Authorization =
                new AuthenticationHeaderValue(
                    "Bearer",
                    apiKey);

            request.Content = JsonContent.Create(requestBody);

            // Send request
            using var response = await _httpClient.SendAsync(
                request,
                cancellationToken);

            var responseText = await response.Content
                .ReadAsStringAsync(cancellationToken);

            // Handle API errors
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError(
                    "AI API request failed. " +
                    "Provider: {Provider}, " +
                    "StatusCode: {StatusCode}",
                    provider,
                    (int)response.StatusCode);

                throw new HttpRequestException(
                    $"AI API request failed. HTTP {(int)response.StatusCode}",
                    null,
                    response.StatusCode);
            }

            // Parse AI response
            using var json = JsonDocument.Parse(responseText);

            var answer = json.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString();

            return answer ?? string.Empty;
        }
    }
}