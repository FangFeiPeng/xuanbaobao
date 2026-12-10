using Microsoft.AspNetCore.Mvc;
using System.Text;
using XuanBaoAI.Api.Services.Files;

namespace XuanBaoAI.Api.Controllers;

[ApiController]
[Route("api/file")]
public class FileController : ControllerBase
{
    private readonly TextFileService _fileService;

    public FileController(TextFileService fileService)
    {
        _fileService = fileService;
    }

    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(2 * 1024 * 1024)]
    public async Task<IActionResult> Upload(
        IFormFile file,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _fileService.ReadAsync(
                file,
                cancellationToken);

            return Ok(result);
        }
        catch (DecoderFallbackException)
        {
            return BadRequest(new
            {
                success = false,
                error = "File must be UTF-8 encoded."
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
    }
}