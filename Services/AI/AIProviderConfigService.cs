using XuanBaoAI.Api.Models.AI;

namespace XuanBaoAI.Api.Services.AI;

public class AIProviderConfigService
{
    private readonly IConfiguration _configuration;

    public AIProviderConfigService(
        IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public string GetDefaultProvider()
    {
        return _configuration["AI:DefaultProvider"] ?? "";
    }

    public AIProviderConfig GetProvider(string providerId)
    {
        var section = _configuration.GetSection(
            $"AI:Providers:{providerId}");

        if (!section.Exists())
        {
            throw new ArgumentException(
                $"Unknown AI provider: {providerId}");
        }

        var config = new AIProviderConfig
        {
            Id = providerId,
            Name = section["Name"] ?? providerId,
            Type = section["Type"] ?? "",
            BaseUrl = section["BaseUrl"] ?? "",
            DefaultModel = section["DefaultModel"] ?? "",
            Models = section.GetSection("Models")
                .Get<string[]>() ?? Array.Empty<string>(),
            Enabled = section.GetValue<bool>("Enabled"),
            ApiKey = section["ApiKey"] ?? ""
        };

        return config;
    }

    public AIProviderConfig ResolveProvider(
        string? providerId,
        string? modelId)
    {
        var id = string.IsNullOrWhiteSpace(providerId)
            ? GetDefaultProvider()
            : providerId;

        if (string.IsNullOrWhiteSpace(id))
        {
            throw new ArgumentException(
                "No default AI provider configured.");
        }

        var provider = GetProvider(id);

        if (!provider.Enabled)
        {
            throw new ArgumentException(
                $"AI provider is disabled: {id}");
        }

        if (provider.Type != "OpenAICompatible")
        {
            throw new ArgumentException(
                $"Unsupported AI provider type: {provider.Type}");
        }

        var model = string.IsNullOrWhiteSpace(modelId)
            ? provider.DefaultModel
            : modelId;

        if (string.IsNullOrWhiteSpace(model) ||
            !provider.Models.Contains(model))
        {
            throw new ArgumentException(
                $"Unsupported AI model: {model}");
        }

        if (string.IsNullOrWhiteSpace(provider.BaseUrl))
        {
            throw new InvalidOperationException(
                "AI BaseUrl is missing.");
        }

        if (string.IsNullOrWhiteSpace(provider.ApiKey))
        {
            throw new InvalidOperationException(
                $"API Key is missing for provider: {id}");
        }

        return provider;
    }
    public List<AIProviderConfig> GetEnabledProviders()
    {
        var providers = new List<AIProviderConfig>();

        var section = _configuration.GetSection("AI:Providers");

        foreach (var child in section.GetChildren())
        {
            var provider = GetProvider(child.Key);

            if (provider.Enabled)
            {
                providers.Add(provider);
            }
        }

        return providers;
    }
}