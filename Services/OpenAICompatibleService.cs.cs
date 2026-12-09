using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using XuanBaoAI.Api.Interfaces;
using XuanBaoAI.Api.Models;

namespace XuanBaoAI.Api.Services
{
    public class OpenAICompatibleService : IAIService
    {
        private readonly HttpClient _httpClient;
        private readonly IConfiguration _configuration;
        private readonly ILogger<OpenAICompatibleService> _logger;

        public OpenAICompatibleService(
            HttpClient httpClient,
            IConfiguration configuration,
            ILogger<OpenAICompatibleService> logger)
        {
            _httpClient = httpClient;
            _configuration = configuration;
            _logger = logger;
        }

        public async Task<string> ChatAsync(
            string provider,
            string model,
            List<ChatMessage> messages,
            CancellationToken cancellationToken = default)
        {
            // 读取 AI 服务商配置
            var section = _configuration.GetSection(
                $"AI:Providers:{provider}");

            if (!section.Exists())
            {
                throw new ArgumentException(
                    $"AI 服务商不存在：{provider}");
            }

            // 检查是否启用
            if (!section.GetValue<bool>("Enabled"))
            {
                throw new ArgumentException(
                    $"AI 服务商未启用：{provider}");
            }

            // 检查服务类型
            var type = section["Type"];

            if (type != "OpenAICompatible")
            {
                throw new ArgumentException(
                    $"暂不支持该服务类型：{type}");
            }

            // 获取配置
            var baseUrl = section["BaseUrl"];
            var apiKey = section["ApiKey"];
            var allowedModels =
                section.GetSection("Models")
                    .Get<string[]>() ?? Array.Empty<string>();

            if (!allowedModels.Contains(model))
            {
                throw new ArgumentException(
                    $"不支持的模型：{model}");
            }

            if (string.IsNullOrWhiteSpace(baseUrl))
            {
                throw new InvalidOperationException(
                    "AI BaseUrl 未配置");
            }

            if (string.IsNullOrWhiteSpace(apiKey))
            {
                throw new InvalidOperationException(
                    $"{provider} API Key 未配置");
            }

            // 构建请求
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
                    "Bearer", apiKey);

            request.Content = JsonContent.Create(requestBody);

            // 发送请求
            using var response = await _httpClient.SendAsync(
                request,
                cancellationToken);

            var responseText = await response.Content
                .ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                Console.WriteLine("===== QWEN API ERROR =====");

                Console.WriteLine(
                    $"Status: {(int)response.StatusCode}");

                Console.WriteLine(
                    $"Body: {responseText}");

                Console.WriteLine("==========================");
            }
            Console.WriteLine("========== UPSTREAM RESPONSE ==========");

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError(
                    "AI API 请求失败。Provider: {Provider}, " +
                    "StatusCode: {StatusCode}, Response: {Response}",
                    provider,
                    (int)response.StatusCode,
                    responseText);

                throw new HttpRequestException(
                    $"AI API 请求失败，HTTP {(int)response.StatusCode}",
                    null,
                    response.StatusCode);
            }

            // 解析回答
            using var json = JsonDocument.Parse(responseText);

            var answer = json.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString();

            return answer ?? "AI 没有返回内容。";
        }
    }
}