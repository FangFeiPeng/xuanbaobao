using System.Text;
using XuanBaoAI.Api.Models.Files;

namespace XuanBaoAI.Api.Services.Files;

public class TextFileService
{
    private const long MaxFileSize = 1024 * 1024;

    private static readonly HashSet<string> AllowedExtensions =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ".txt",
            ".json",
            ".cs",
            ".ts",
            ".js",
            ".html",
            ".css",
            ".scss",
            ".md"
        };

    public async Task<FileUploadResponse> ReadAsync(
        IFormFile file,
        CancellationToken cancellationToken)
    {
        if (file == null || file.Length == 0)
        {
            throw new ArgumentException("File is empty.");
        }

        if (file.Length > MaxFileSize)
        {
            throw new ArgumentException(
                "File exceeds the 1MB limit.");
        }

        var extension = Path.GetExtension(file.FileName);

        if (!AllowedExtensions.Contains(extension))
        {
            throw new ArgumentException(
                "Unsupported file type.");
        }

        using var stream = file.OpenReadStream();

        using var reader = new StreamReader(
            stream,
            new UTF8Encoding(false, true),
            detectEncodingFromByteOrderMarks: true);

        var content = await reader.ReadToEndAsync(
            cancellationToken);

        if (content.Contains('\0'))
        {
            throw new ArgumentException(
                "Binary content is not supported.");
        }

        return new FileUploadResponse
        {
            FileName = Path.GetFileName(file.FileName),
            Extension = extension,
            FileSize = file.Length,
            Content = content
        };
    }
}