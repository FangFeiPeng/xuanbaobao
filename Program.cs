using XuanBaoAI.Api.Interfaces;
using XuanBaoAI.Api.Services.AI;
using XuanBaoAI.Api.Services.Chat;
using XuanBaoAI.Api.Services.Files;
var builder = WebApplication.CreateBuilder(args);

// Controllers
builder.Services.AddControllers();

// Swagger
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddScoped<TextFileService>();
// CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AngularDev", policy =>
    {
        policy
            .WithOrigins("http://localhost:4200")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

// AI provider configuration
builder.Services.AddSingleton<AIProviderConfigService>();

// Standard AI chat
builder.Services.AddHttpClient<
    IAIService,
    OpenAICompatibleService>(
    client =>
    {
        client.Timeout = TimeSpan.FromMinutes(3);
    });

// Streaming HTTP client
builder.Services.AddHttpClient("AIStream", client =>
{
    client.Timeout = Timeout.InfiniteTimeSpan;
});

// Streaming AI service
builder.Services.AddTransient<AIStreamService>();

// SQLite chat history
builder.Services.AddSingleton<ChatHistoryService>();

var app = builder.Build();

// Initialize SQLite database
using (var scope = app.Services.CreateScope())
{
    var historyService = scope.ServiceProvider
        .GetRequiredService<ChatHistoryService>();

    historyService.InitializeDatabase();
}

// Swagger
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// HTTPS
app.UseHttpsRedirection();

// CORS
app.UseCors("AngularDev");

// Controllers
app.MapControllers();

app.Run();