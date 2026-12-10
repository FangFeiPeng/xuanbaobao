using Microsoft.AspNetCore.Mvc;
using XuanBaoAI.Api.Models;
using XuanBaoAI.Api.Services.AI;

namespace XuanBaoAI.Api.Controllers;

[ApiController]
[Route("api/chat/stream")]
public class ChatStreamController : ControllerBase
{
    private readonly AIStreamService _streamService;
    private readonly ILogger<ChatStreamController> _logger;

    public ChatStreamController(
        AIStreamService streamService,
        ILogger<ChatStreamController> logger)
    {
        _streamService = streamService;
        _logger = logger;
    }

    [HttpPost]
    public async Task<IActionResult> Stream(
        [FromBody] ChatRequest request,
        CancellationToken cancellationToken)
    {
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
                error = "Invalid chat messages."
            });
        }

        try
        {
            using var upstreamResponse =
                await _streamService.CreateStreamAsync(
                    request.Provider,
                    request.Model,
                    request.Messages,
                    cancellationToken);

            if (!upstreamResponse.IsSuccessStatusCode)
            {
                _logger.LogWarning(
                    "AI stream failed. Status: {StatusCode}",
                    (int)upstreamResponse.StatusCode);

                return StatusCode(502, new
                {
                    success = false,
                    error = "AI stream request failed.",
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
            return new EmptyResult();
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "AI stream connection failed.");

            if (!Response.HasStarted)
            {
                return StatusCode(502, new
                {
                    success = false,
                    error = "AI stream service unavailable."
                });
            }

            HttpContext.Abort();
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "AI stream processing failed.");

            if (!Response.HasStarted)
            {
                return StatusCode(500, new
                {
                    success = false,
                    error = "Internal stream processing error."
                });
            }

            HttpContext.Abort();
            return new EmptyResult();
        }
    }
}