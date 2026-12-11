using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.IO;
using System.Security.Cryptography;
using XuanBaoAI.DesktopPet.Views;

namespace XuanBaoAI.DesktopPet;
public partial class MainWindow : Window
{
    private readonly DispatcherTimer _timer = new();
    private readonly Dictionary<string, (List<BitmapSource> Frames, PetPack.AnimationInfo Info)> _animations = new();
    private DateTime _nextFrame = DateTime.UtcNow;
    private string _action = "idle";
    private ChatWindow? _chatWindow;
    private int _frame;
    private DateTime _lastInteraction = DateTime.UtcNow;
    private DateTime _lastPlay = DateTime.UtcNow;
    private Point _down;
    private bool _dragging;
    private bool _moved;

    public MainWindow()
    {
        InitializeComponent();
        Loaded += (_, _) => { LoadPack(); RestorePosition(); };
        _timer.Tick += (_, _) => Tick();
        _timer.Interval = TimeSpan.FromMilliseconds(125);
        _timer.Start();
    }

    private void LoadPack()
    {
        try
        {
            var dir = Path.Combine(AppContext.BaseDirectory, "Assets", "Pet");
            var config = Path.Combine(dir, "pet.manifest.json");
            if (!File.Exists(config)) { ShowHint("缺少 Assets/Pet/pet.manifest.json"); return; }
            var pack = PetPack.Load(config);
            var imagePath = Path.GetFullPath(Path.Combine(dir, pack.Atlas.Path.Replace('/', Path.DirectorySeparatorChar)));
            var root = Path.GetFullPath(dir) + Path.DirectorySeparatorChar;
            if (!imagePath.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("贴图路径超出角色目录");
            if (!File.Exists(imagePath)) throw new FileNotFoundException("找不到贴图", imagePath);
            var actualHash = Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(imagePath)));
            if (!actualHash.Equals(pack.Atlas.Sha256, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("贴图 SHA-256 校验失败");
            var atlas = new BitmapImage();
            atlas.BeginInit(); atlas.UriSource = new Uri(imagePath); atlas.CacheOption = BitmapCacheOption.OnLoad; atlas.EndInit(); atlas.Freeze();
            if (atlas.PixelWidth != pack.Atlas.Width || atlas.PixelHeight != pack.Atlas.Height)
                throw new InvalidDataException("贴图尺寸与 manifest 不一致");
            foreach (var info in pack.Animations)
            {
                var frames = new List<BitmapSource>();
                for (int i = 0; i < info.FrameCount; i++)
                {
                    var crop = new CroppedBitmap(atlas, new Int32Rect(i * pack.Atlas.CellWidth,
                        info.Row * pack.Atlas.CellHeight, pack.Atlas.CellWidth, pack.Atlas.CellHeight));
                    crop.Freeze(); frames.Add(crop);
                }
                _animations[info.Id] = (frames, info);
            }
            if (!_animations.ContainsKey("idle")) throw new InvalidDataException("角色包缺少 idle 动画");
            _timer.Interval = TimeSpan.FromMilliseconds(30);
            Hint.Visibility = Visibility.Collapsed;
            Draw();
        }
        catch (Exception e) { ShowHint("角色包加载失败: " + e.Message); }
    }

    private void ShowHint(string text) { HintText.Text = text; Hint.Visibility = Visibility.Visible; }
    private void SetAction(string action)
    {
        if (!_animations.ContainsKey(action) || _action == action) return;
        _action = action; _frame = 0; _nextFrame = DateTime.UtcNow; Draw();
    }
    private void Draw()
    {
        if (!_animations.TryGetValue(_action, out var anim) || anim.Frames.Count == 0) return;
        PetImage.Source = anim.Frames[Math.Min(_frame, anim.Frames.Count - 1)];
    }
    private void Tick()
    {
        if (_animations.Count == 0) return;
        var now = DateTime.UtcNow;
        if (now >= _nextFrame && _animations.TryGetValue(_action, out var current))
        {
            var duration = current.Info.FrameDurationsMs[_frame];
            _nextFrame = now.AddMilliseconds(duration);
            _frame++;
            if (_frame >= current.Frames.Count)
            {
                if (current.Info.Loop) _frame = 0;
                else { _action = _animations.ContainsKey(current.Info.ReturnTo) ? current.Info.ReturnTo : "idle"; _frame = 0; }
            }
            Draw();
        }
        if (_action == "idle" && (now - _lastInteraction).TotalSeconds > 90) SetAction("waiting");
        else if (_action == "idle" && (now - _lastPlay).TotalSeconds > 14)
        {
            _lastPlay = now;
            SetAction("waving");
        }
    }
    private void OnMouseDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ChangedButton != MouseButton.Left) return;
        _down = e.GetPosition(this); _dragging = true; _moved = false;
        CaptureMouse();
    }
    private void OnMouseMove(object sender, MouseEventArgs e)
    {
        if (!_dragging || e.LeftButton != MouseButtonState.Pressed) return;
        var screen = PointToScreen(e.GetPosition(this));
        var start = PointToScreen(_down);
        var dx = (screen.X - start.X) / (PresentationSource.FromVisual(this)?.CompositionTarget?.TransformToDevice.M11 ?? 1);
        var dy = (screen.Y - start.Y) / (PresentationSource.FromVisual(this)?.CompositionTarget?.TransformToDevice.M22 ?? 1);
        if (Math.Abs(dx) + Math.Abs(dy) > 4) _moved = true;
        Left += dx; Top += dy;
    }
    private void OnMouseUp(object sender, MouseButtonEventArgs e)
    {
        if (e.ChangedButton != MouseButton.Left || !_dragging) return;
        _dragging = false; ReleaseMouseCapture();
        _lastInteraction = DateTime.UtcNow;
        if (_moved) SavePosition(); else { _action = "idle"; SetAction("jumping"); }
    }
    private void OnRightClick(object sender, MouseButtonEventArgs e)
    {
        var menu = new System.Windows.Controls.ContextMenu();
        var chat = new System.Windows.Controls.MenuItem { Header = "AI 聊天" };
        chat.Click += (_, _) => OpenChat();
        var reset = new System.Windows.Controls.MenuItem { Header = "恢复位置" };
        reset.Click += (_, _) => { Left = SystemParameters.WorkArea.Right - Width - 20; Top = SystemParameters.WorkArea.Bottom - Height - 20; SavePosition(); };
        var idle = new System.Windows.Controls.MenuItem { Header = "测试：待机" };
        idle.Click += (_, _) => { _action = "waiting"; SetAction("idle"); };
        var wave = new System.Windows.Controls.MenuItem { Header = "测试：挥手" };
        wave.Click += (_, _) => { _action = "idle"; SetAction("waving"); };
        var wait = new System.Windows.Controls.MenuItem { Header = "测试：等待" };
        wait.Click += (_, _) => { _action = "idle"; SetAction("waiting"); };
        var quit = new System.Windows.Controls.MenuItem { Header = "退出" };
        quit.Click += (_, _) => Close();
        menu.Items.Add(chat); menu.Items.Add(idle); menu.Items.Add(wave); menu.Items.Add(wait); menu.Items.Add(reset); menu.Items.Add(quit); menu.IsOpen = true;
    }
    private void OpenChat()
    {
        if (_chatWindow == null)
        {
            _chatWindow = new ChatWindow();
            _chatWindow.ChatStateChanged += state =>
            {
                if (state == "thinking") { _action = "idle"; SetAction("review"); }
                else if (state == "failed") { _action = "idle"; SetAction("failed"); }
                else { _action = "waiting"; SetAction("idle"); }
            };
            _chatWindow.Closed += (_, _) => { _chatWindow = null; _action = "waiting"; SetAction("idle"); };
            _chatWindow.Show();
        }
        else { _chatWindow.Show(); _chatWindow.Activate(); }
    }
    private string SettingsPath => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "XuanBaoAI", "pet-position.txt");
    private void RestorePosition()
    {
        Left = SystemParameters.WorkArea.Right - Width - 20; Top = SystemParameters.WorkArea.Bottom - Height - 20;
        if (!File.Exists(SettingsPath)) return;
        var parts = File.ReadAllText(SettingsPath).Split(',');
        if (parts.Length == 2 && double.TryParse(parts[0], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var x) && double.TryParse(parts[1], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var y))
        { Left = x; Top = y; }
    }
    private void SavePosition()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(SettingsPath)!);
        File.WriteAllText(SettingsPath, Left.ToString(System.Globalization.CultureInfo.InvariantCulture) + "," + Top.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }
    private void OnClosing(object? sender, System.ComponentModel.CancelEventArgs e) { _timer.Stop(); _chatWindow?.Close(); SavePosition(); }
}
