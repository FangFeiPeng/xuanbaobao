using XuanBaoAI.Api.Interfaces;
using XuanBaoAI.Api.Services;


var builder = WebApplication.CreateBuilder(args);
// 注册 SQLite 聊天历史服务
builder.Services.AddSingleton<ChatHistoryService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AngularDev", policy =>
    {
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});
// 注册控制器
builder.Services.AddControllers();

// 注册 OpenAPI
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// 注册 DeepSeek AI 服务
builder.Services.AddHttpClient<
    IAIService,
    OpenAICompatibleService>(
    client =>
    {
        client.Timeout = TimeSpan.FromMinutes(3);
    });
// 流式 AI HTTP 客户端
builder.Services.AddHttpClient("AIStream", client =>
{
    client.Timeout = Timeout.InfiniteTimeSpan;
});
var app = builder.Build();
// 启动时初始化 SQLite 数据库
using (var scope = app.Services.CreateScope())
{
    var historyService =
        scope.ServiceProvider
            .GetRequiredService<ChatHistoryService>();

    historyService.InitializeDatabase();
}
app.UseCors("AngularDev");
// 开发环境
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.MapControllers();

app.Run();