using Microsoft.AspNetCore.Mvc;
using XuanBaoAI.Api.Interfaces;
using XuanBaoAI.Api.Models;

namespace XuanBaoAI.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ChatController : ControllerBase
    {
        private readonly IAIService _aiService;
        private readonly IConfiguration _configuration;
        private readonly ILogger<ChatController> _logger;

        public ChatController(
            IAIService aiService,
            IConfiguration configuration,
            ILogger<ChatController> logger)
        {
            _aiService = aiService;
            _configuration = configuration;
            _logger = logger;
        }

        [HttpPost]
        public async Task<IActionResult> Chat(
            [FromBody] ChatRequest request,
            CancellationToken cancellationToken)
        {
            // 默认服务商
            var provider = request.Provider;

            if (string.IsNullOrWhiteSpace(provider))
            {
                provider = _configuration[
                    "AI:DefaultProvider"];
            }

            if (string.IsNullOrWhiteSpace(provider))
            {
                return BadRequest(new
                {
                    success = false,
                    error = "未配置默认 AI 服务商"
                });
            }

            // 默认模型
            var model = request.Model;

            if (string.IsNullOrWhiteSpace(model))
            {
                model = _configuration[
                    $"AI:Providers:{provider}:DefaultModel"];
            }

            if (string.IsNullOrWhiteSpace(model))
            {
                return BadRequest(new
                {
                    success = false,
                    error = "未指定 AI 模型"
                });
            }

            // 验证聊天消息
            if (request.Messages == null ||
                request.Messages.Count == 0 ||
                request.Messages.Any(m =>
                    m == null ||
                    string.IsNullOrWhiteSpace(m.Content) ||
                    (m.Role != "user" &&
                     m.Role != "assistant")))
            {
                return BadRequest(new
                {
                    success = false,
                    error = "聊天消息无效"
                });
            }

            try
            {
                var answer = await _aiService.ChatAsync(
                    provider,
                    model,
                    request.Messages,
                    cancellationToken);

                return Ok(new
                {
                    success = true,
                    provider,
                    model,
                    answer
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    error = ex.Message
                });
            }
            catch (OperationCanceledException)
                when (cancellationToken.IsCancellationRequested)
            {
                return new StatusCodeResult(499);
            }
            catch (HttpRequestException ex)
            {
                _logger.LogError(
                    ex,
                    "AI API 调用失败");

                return StatusCode(502, new
                {
                    success = false,
                    error = "AI 服务调用失败",
                    upstreamStatusCode = ex.StatusCode.HasValue
                        ? (int)ex.StatusCode.Value
                        : (int?)null
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "AI 服务异常");

                return StatusCode(500, new
                {
                    success = false,
                    error = "服务器内部错误"
                });
            }
        }
    }
}