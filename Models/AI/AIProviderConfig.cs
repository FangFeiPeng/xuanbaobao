namespace XuanBaoAI.Api.Models.AI;

public class AIProviderConfig
{
    public string Id { get; set; } = "";

    public string Name { get; set; } = "";

    public string Type { get; set; } = "";

    public string BaseUrl { get; set; } = "";

    public string DefaultModel { get; set; } = "";

    public string[] Models { get; set; } = Array.Empty<string>();

    public bool Enabled { get; set; }

    public string ApiKey { get; set; } = "";
}