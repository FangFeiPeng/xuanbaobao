using Microsoft.AspNetCore.Mvc;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using XuanBaoAI.Api.Models;

namespace XuanBaoAI.Api.Controllers
{
    [ApiController]
    [Route("api/chat/stream")]
    public class ChatStreamController : ControllerBase
    {
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly IConfiguration _configuration;
        private readonly ILogger<ChatStreamController> _logger;

        public ChatStreamController(
            IHttpClientFactory httpClientFactory,
            IConfiguration configuration,
            ILogger<ChatStreamController> logger)
        {
            _httpClientFactory = httpClientFactory;
            _configuration = configuration;
            _logger = logger;
        }

        [HttpPost]
        public async Task<IActionResult> Stream(
            [FromBody] ChatRequest request,
            CancellationToken cancellationToken)
        {
            var provider = request.Provider;

            if (string.IsNullOrWhiteSpace(provider))
            {
                provider = _configuration["AI:DefaultProvider"];
            }

            if (string.IsNullOrWhiteSpace(provider))
            {
                return BadRequest("未配置 AI 服务商");
            }

            var section = _configuration.GetSection(
                $"AI:Providers:{provider}");

            if (!section.Exists() ||
                !section.GetValue<bool>("Enabled"))
            {
                return BadRequest("AI 服务商不存在或未启用");
            }

            if (section["Type"] != "OpenAICompatible")
            {
                return BadRequest("当前接口不支持该服务类型");
            }

            var model = request.Model;

            if (string.IsNullOrWhiteSpace(model))
            {
                model = section["DefaultModel"];
            }

            var allowedModels =
                section.GetSection("Models")
                    .Get<string[]>() ?? Array.Empty<string>();

            if (string.IsNullOrWhiteSpace(model) ||
                !allowedModels.Contains(model))
            {
                return BadRequest("模型未配置或不受支持");
            }

            if (request.Messages == null ||
                request.Messages.Count == 0 ||
                request.Messages.Any(m =>
                    m == null ||
                    string.IsNullOrWhiteSpace(m.Content) ||
                    (m.Role != "user" &&
                     m.Role != "assistant")))
            {
                return BadRequest("聊天消息无效");
            }

            var baseUrl = section["BaseUrl"];
            var apiKey = section["ApiKey"];

            if (string.IsNullOrWhiteSpace(baseUrl) ||
                string.IsNullOrWhiteSpace(apiKey))
            {
                return StatusCode(500, "AI 服务配置不完整");
            }

            // 当前仅允许 HTTPS 云端 API
            if (!Uri.TryCreate(
                    baseUrl,
                    UriKind.Absolute,
                    out var uri) ||
                uri.Scheme != Uri.UriSchemeHttps)
            {
                return BadRequest("AI API 地址无效");
            }

            var requestBody = new
            {
                model,
                messages = request.Messages.Select(m => new
                {
                    role = m.Role,
                    content = m.Content
                }).ToArray(),

                stream = true
            };

            var client = _httpClientFactory.CreateClient(
                "AIStream");

            using var upstreamRequest =
                new HttpRequestMessage(
                    HttpMethod.Post,
                    $"{baseUrl.TrimEnd('/')}/chat/completions");

            upstreamRequest.Headers.Authorization =
                new AuthenticationHeaderValue(
                    "Bearer",
                    apiKey);

            upstreamRequest.Content =
                JsonContent.Create(requestBody);

            try
            {
                using var upstreamResponse =
                    await client.SendAsync(
                        upstreamRequest,
                        HttpCompletionOption.ResponseHeadersRead,
                        cancellationToken);

                // 在开始流式响应之前检查上游状态
                if (!upstreamResponse.IsSuccessStatusCode)
                {
                    _logger.LogWarning(
                        "AI 流式请求失败：{StatusCode}",
                        (int)upstreamResponse.StatusCode);

                    return StatusCode(502, new
                    {
                        success = false,
                        error = "AI 流式服务调用失败",
                        upstreamStatusCode =
                            (int)upstreamResponse.StatusCode
                    });
                }

                Response.StatusCode = 200;
                Response.ContentType =
                    "text/event-stream; charset=utf-8";

                Response.Headers.CacheControl = "no-cache";
                Response.Headers["X-Accel-Buffering"] = "no";

                await Response.StartAsync(cancellationToken);

                // 将上游 SSE 数据转发给 Angular
                await using var upstreamStream =
                    await upstreamResponse.Content.ReadAsStreamAsync(
                        cancellationToken);

                await upstreamStream.CopyToAsync(
                    Response.Body,
                    cancellationToken);

                await Response.Body.FlushAsync(
                    cancellationToken);

                return new EmptyResult();
            }
            catch (OperationCanceledException)
                when (cancellationToken.IsCancellationRequested)
            {
                return new EmptyResult();
            }
            catch (HttpRequestException ex)
            {
                _logger.LogError(
                    ex,
                    "AI 流式连接失败");

                if (!Response.HasStarted)
                {
                    return StatusCode(502, new
                    {
                        success = false,
                        error = "无法连接 AI 流式服务"
                    });
                }

                HttpContext.Abort();
                return new EmptyResult();
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "AI 流式处理异常");

                if (!Response.HasStarted)
                {
                    return StatusCode(500, new
                    {
                        success = false,
                        error = "流式处理发生内部错误"
                    });
                }

                HttpContext.Abort();
                return new EmptyResult();
            }
        }
    }
}