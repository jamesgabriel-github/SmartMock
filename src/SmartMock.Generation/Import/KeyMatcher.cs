namespace SmartMock.Generation.Import;

/// <summary>Which key entry answers which item (docs/07 section 3.3).</summary>
internal static class KeyMatcher
{
    /// <returns>Each item's entry, and the numbers of the entries that answer nothing.</returns>
    public static (IReadOnlyDictionary<PaperItem, KeyEntry> Matched, IReadOnlyList<int> Unmatched) Match(
        IReadOnlyList<PaperItem> items, IReadOnlyList<KeyGroup> groups)
    {
        var matched = new Dictionary<PaperItem, KeyEntry>();
        var used = new HashSet<KeyEntry>();

        // Entries with the same number are given out in the key's order.
        void Give(IEnumerable<PaperItem> to, IReadOnlyList<KeyEntry> from)
        {
            var waiting = from.GroupBy(entry => entry.Number).ToDictionary(group => group.Key, group => new Queue<KeyEntry>(group));
            foreach (var item in to)
            {
                if (!waiting.TryGetValue(item.Number, out var entries) || !entries.TryDequeue(out var entry)) continue;

                used.Add(entry);
                matched[item] = entry;
            }
        }

        var entries = groups.SelectMany(group => group.Entries).ToList();
        if (groups.All(group => group.PartId is not null) && items.Any(item => item.PartId is not null))
        {
            // The key names its parts.
            var parts = items.ToLookup(item => item.PartId);
            foreach (var part in groups.GroupBy(group => group.PartId))
            {
                Give(parts[part.Key], [.. part.SelectMany(group => group.Entries)]);
            }
        }
        else
        {
            var runs = items.GroupBy(item => item.Run).Select(run => run.ToList()).ToList();
            if (runs.Count == 1 && entries.Select(entry => entry.Number).Distinct().Count() == entries.Count)
            {
                // One numbering all through, and no number twice in the key.
                Give(runs[0], entries);
            }
            else
            {
                // Each time the key's numbering starts again, it moves to the next part. An essay part
                // usually has no key, so it's passed over when that makes the two line up.
                if (runs.Count != groups.Count)
                {
                    var answerable = runs.Where(run => run.Any(item => item.Type != PartType.Essay)).ToList();
                    if (answerable.Count == groups.Count) runs = answerable;
                }

                foreach (var (run, group) in runs.Zip(groups)) Give(run, group.Entries);
            }
        }

        return (matched, [.. entries.Where(entry => !used.Contains(entry)).Select(entry => entry.Number)]);
    }
}
