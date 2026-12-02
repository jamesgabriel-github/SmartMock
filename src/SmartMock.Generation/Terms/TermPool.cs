namespace SmartMock.Generation.Terms;

/// <summary>
/// Everything found across the whole text, by kind and in the order found. Wrong options come from here.
/// A term is "strong" when a definition, called, also known as or list rule found it.
/// </summary>
public sealed class TermPool
{
    private readonly Dictionary<AnswerKind, List<string>> _all = [];
    private readonly Dictionary<AnswerKind, List<string>> _strong = [];

    public IReadOnlyList<string> All(AnswerKind kind) => _all.GetValueOrDefault(kind) ?? [];

    public IReadOnlyList<string> Strong(AnswerKind kind) => _strong.GetValueOrDefault(kind) ?? [];

    public void Add(AnswerKind kind, string term) => AddTo(_all, kind, term);

    public void AddStrong(AnswerKind kind, string term) => AddTo(_strong, kind, term);

    // A term is listed once, however it's capitalised.
    private static void AddTo(Dictionary<AnswerKind, List<string>> lists, AnswerKind kind, string term)
    {
        if (!lists.TryGetValue(kind, out var list))
        {
            lists[kind] = list = [];
        }

        if (!list.Contains(term, StringComparer.OrdinalIgnoreCase))
        {
            list.Add(term);
        }
    }
}
