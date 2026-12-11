using System.Text.Json;
using System.IO;
namespace XuanBaoAI.DesktopPet;
public sealed class PetPack
{
    public sealed class AtlasInfo
    {
        public string Path { get; set; } = "";
        public string Sha256 { get; set; } = "";
        public int Width { get; set; }
        public int Height { get; set; }
        public int Columns { get; set; }
        public int Rows { get; set; }
        public int CellWidth { get; set; }
        public int CellHeight { get; set; }
    }
    public sealed class AnimationInfo
    {
        public string Id { get; set; } = "";
        public int Row { get; set; }
        public int FrameCount { get; set; }
        public int[] FrameDurationsMs { get; set; } = Array.Empty<int>();
        public bool Loop { get; set; }
        public string ReturnTo { get; set; } = "idle";
    }
    public int SchemaVersion { get; set; }
    public AtlasInfo Atlas { get; set; } = new();
    public List<AnimationInfo> Animations { get; set; } = new();
    public static PetPack Load(string path)
    {
        var pack = JsonSerializer.Deserialize<PetPack>(File.ReadAllText(path),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true }) ?? throw new InvalidDataException("角色包为空");
        if (pack.SchemaVersion != 1 || pack.Atlas.Columns < 1 || pack.Atlas.Columns > 64 ||
            pack.Atlas.Rows < 1 || pack.Atlas.Rows > 64 || pack.Atlas.CellWidth < 1 || pack.Atlas.CellHeight < 1 ||
            pack.Atlas.Width != pack.Atlas.Columns * pack.Atlas.CellWidth ||
            pack.Atlas.Height != pack.Atlas.Rows * pack.Atlas.CellHeight ||
            pack.Animations.Count == 0)
            throw new InvalidDataException("角色包配置无效");
        foreach (var a in pack.Animations)
            if (a.Row < 0 || a.Row >= pack.Atlas.Rows || a.FrameCount < 1 ||
                a.FrameCount > pack.Atlas.Columns || a.FrameDurationsMs.Length != a.FrameCount ||
                a.FrameDurationsMs.Any(ms => ms < 30 || ms > 10000))
                throw new InvalidDataException("动画配置无效: " + a.Id);
        return pack;
    }
}
