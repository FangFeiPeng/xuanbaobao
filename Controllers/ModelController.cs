using Microsoft.AspNetCore.Mvc;

namespace XuanBaoAI.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ModelController : ControllerBase
    {
        private readonly IConfiguration _configuration;

        public ModelController(
            IConfiguration configuration)
        {
            _configuration = configuration;
        }

        [HttpGet]
        public IActionResult GetModels()
        {
            var providersSection =
                _configuration.GetSection("AI:Providers");

            var providers = providersSection
                .GetChildren()
                .Where(p => p.GetValue<bool>("Enabled"))
                .Select(p => new
                {
                    id = p.Key,
                    name = p["Name"],
                    defaultModel = p["DefaultModel"],
                    models = p.GetSection("Models")
                        .Get<string[]>() ?? Array.Empty<string>()
                })
                .ToList();

            return Ok(new
            {
                defaultProvider =
                    _configuration["AI:DefaultProvider"],

                providers
            });
        }
    }
}