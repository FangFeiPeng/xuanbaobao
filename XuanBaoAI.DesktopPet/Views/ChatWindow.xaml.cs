using System.Windows;
using System.Windows.Input;
using XuanBaoAI.DesktopPet.Services;

namespace XuanBaoAI.DesktopPet.Views;
public partial class ChatWindow : Window
{
    private readonly AiChatService _chat = new();
    private readonly XuanBaoAI.DesktopPet.Services.WindowsTtsService _tts = new();
    private CancellationTokenSource? _pending;
    public event Action<string>? ChatStateChanged;

    public ChatWindow()
    {
        InitializeComponent();
        Loaded += async (_, _) => await InitializeAsync();
        Closed += (_, _) => { _pending?.Cancel(); _tts.Dispose(); _chat.Dispose(); };
    }
    private async Task InitializeAsync()
    {
        try
        {
            await _chat.InitializeAsync(CancellationToken.None);
            Status.Text = $"已连接：{_chat.Provider} / {_chat.Model}";
            SendButton.IsEnabled = true;
            RefreshButton.IsEnabled = true;
            RenderHistory();
        }
        catch (Exception e)
        {
            Status.Text = "连接失败：" + e.Message;
            History.AppendText("请先启动 XuanBaoAI.Api，默认地址 http://localhost:5055。\n");
        }
    }
    private void RenderHistory()
    {
        History.Clear();
        foreach (var (role, content) in _chat.Messages)
            History.AppendText($"{(role == "user" ? "我" : "轩宝宝")}：{content}\n\n");
        History.ScrollToEnd();
    }
    private async void OnRefresh(object sender, RoutedEventArgs e)
    {
        if (_pending != null) return;
        RefreshButton.IsEnabled = false;
        try
        {
            await _chat.RefreshLatestAsync(CancellationToken.None);
            RenderHistory();
            Status.Text = "已同步网页聊天记录";
        }
        catch (Exception ex) { Status.Text = "同步失败：" + ex.Message; }
        finally { RefreshButton.IsEnabled = true; }
    }
    private void OnInputKeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter && Keyboard.Modifiers == ModifierKeys.Control)
        { e.Handled = true; _ = SendAsync(); }
    }
    private void OnSend(object sender, RoutedEventArgs e) => _ = SendAsync();
    private void OnCancel(object sender, RoutedEventArgs e) { _pending?.Cancel(); _tts.Stop(); }
   private void OnTtsToggle(object sender, RoutedEventArgs e) {
       _tts.Enabled = !_tts.Enabled;
       TtsButton.Content = _tts.Enabled ? "🔊 语音开" : "🔇 语音关";
   }
   private void OnTtsStop(object sender, RoutedEventArgs e) => _tts.Stop();
    private async Task SendAsync()
    {
        if (_pending != null || !SendButton.IsEnabled) return;
        var text = Input.Text.Trim();
        if (string.IsNullOrEmpty(text)) return;
        _tts.Stop();
        Input.Clear();
        History.AppendText($"我：{text}\n\n");
        History.ScrollToEnd();
        _pending = new CancellationTokenSource();
        SendButton.IsEnabled = false;
        CancelButton.IsEnabled = true;
        RefreshButton.IsEnabled = false;
        Status.Text = "正在思考...";
        ChatStateChanged?.Invoke("thinking");
        try
        {
            var answer = await _chat.AskAsync(text, _pending.Token);
            History.AppendText($"轩宝宝：{answer}\n\n");
            History.ScrollToEnd();
            Status.Text = "回答完成";
            _tts.Speak(answer);
            ChatStateChanged?.Invoke("idle");
        }
        catch (OperationCanceledException)
        {
            Status.Text = "已取消";
            ChatStateChanged?.Invoke("idle");
        }
        catch (Exception e)
        {
            Status.Text = "请求失败";
            History.AppendText($"错误：{e.Message}\n\n");
            ChatStateChanged?.Invoke("failed");
        }
        finally
        {
            _pending?.Dispose(); _pending = null;
            SendButton.IsEnabled = true; CancelButton.IsEnabled = false; RefreshButton.IsEnabled = true;
        }
    }
}
