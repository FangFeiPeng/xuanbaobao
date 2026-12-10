using Microsoft.AspNetCore.Mvc;
using XuanBaoAI.Api.Services.AI;

namespace XuanBaoAI.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ModelController : ControllerBase
{
    private readonly AIProviderConfigService _configService;

    public ModelController(
        AIProviderConfigService configService)
    {
        _configService = configService;
    }

    [HttpGet]
    public IActionResult GetModels()
    {
        var providers = _configService
            .GetEnabledProviders()
            .Select(p => new
            {
                id = p.Id,
                name = p.Name,
                defaultModel = p.DefaultModel,
                models = p.Models
            })
            .ToList();

        return Ok(new
        {
            defaultProvider =
                _configService.GetDefaultProvider(),

            providers
        });
    }
}