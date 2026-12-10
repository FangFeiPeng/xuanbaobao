namespace XuanBaoAI.Api.Models.Files;

public class FileUploadResponse
{
    public string FileName { get; set; } = "";

    public string Extension { get; set; } = "";

    public long FileSize { get; set; }

    public string Content { get; set; } = "";
}
