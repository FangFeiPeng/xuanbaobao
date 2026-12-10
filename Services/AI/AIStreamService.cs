using System.Net.Http.Headers;
using System.Net.Http.Json;
using XuanBaoAI.Api.Models;

namespace XuanBaoAI.Api.Services.AI;

public class AIStreamService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly AIProviderConfigService _configService;

    public AIStreamService(
        IHttpClientFactory httpClientFactory,
        AIProviderConfigService configService)
    {
        _httpClientFactory = httpClientFactory;
        _configService = configService;
    }

    public async Task<HttpResponseMessage> CreateStreamAsync(
        string? provider,
        string? model,
        List<ChatMessage> messages,
        CancellationToken cancellationToken)
    {
        var config = _configService.ResolveProvider(
            provider,
            model);

        var selectedModel = string.IsNullOrWhiteSpace(model)
            ? config.DefaultModel
            : model;

        var requestBody = new
        {
            model = selectedModel,

            messages = messages.Select(m => new
            {
                role = m.Role,
                content = m.Content
            }).ToArray(),

            stream = true
        };

        var client = _httpClientFactory.CreateClient(
            "AIStream");

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"{config.BaseUrl.TrimEnd('/')}/chat/completions");

        request.Headers.Authorization =
            new AuthenticationHeaderValue(
                "Bearer",
                config.ApiKey);

        request.Content = JsonContent.Create(requestBody);

        return await client.SendAsync(
            request,
            HttpCompletionOption.ResponseHeadersRead,
            cancellationToken);
    }
}