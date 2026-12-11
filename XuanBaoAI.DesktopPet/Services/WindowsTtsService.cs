using System.Speech.Synthesis;

namespace XuanBaoAI.DesktopPet.Services;

/// <summary>Local speech synthesis with start/finish notifications for pet animation.</summary>
public sealed class WindowsTtsService : IDisposable
{
    private readonly SpeechSynthesizer _synth = new();
    private readonly SynchronizationContext? _uiContext;
    private bool _speaking;
    public bool Enabled { get; set; }
    public int Rate
    {
        get => _synth.Rate;
        set => _synth.Rate = Math.Clamp(value, -5, 5);
    }
    public event Action<bool>? SpeakingChanged;
    public IReadOnlyList<string> ChineseVoices => _synth.GetInstalledVoices()
        .Where(v => v.Enabled && v.VoiceInfo.Culture.Name.StartsWith("zh", StringComparison.OrdinalIgnoreCase))
        .Select(v => v.VoiceInfo.Name).ToList();
    public string SelectedVoice => _synth.Voice.Name;
    public bool TrySelectVoice(string name)
    {
        if (!ChineseVoices.Contains(name)) return false;
        _synth.SelectVoice(name);
        return true;
    }
    public WindowsTtsService()
    {
        _uiContext = SynchronizationContext.Current;
        _synth.SpeakStarted += (_, _) => SetSpeaking(true);
        _synth.SpeakCompleted += (_, _) => SetSpeaking(false);
        var first = ChineseVoices.FirstOrDefault();
        if (first != null) TrySelectVoice(first);
    }
    private void SetSpeaking(bool value)
    {
        if (_speaking == value) return;
        _speaking = value;
        if (_uiContext != null) _uiContext.Post(_ => SpeakingChanged?.Invoke(value), null);
        else SpeakingChanged?.Invoke(value);
    }
    public void Speak(string text)
    {
        if (!Enabled || string.IsNullOrWhiteSpace(text)) return;
        Stop();
        var clean = System.Text.RegularExpressions.Regex.Replace(text, @"```[\s\S]*?```", "代码片段。");
        clean = System.Text.RegularExpressions.Regex.Replace(clean, @"https?://\S+", "链接。");
        if (clean.Length > 5000) clean = clean[..5000];
        if (clean.Length > 0) _synth.SpeakAsync(clean);
    }
    public void Stop() => _synth.SpeakAsyncCancelAll();
    public void Dispose() { Stop(); _synth.Dispose(); }
}
