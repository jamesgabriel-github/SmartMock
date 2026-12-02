using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>Starting a generation run, what the job makes of it, and how the page reads it back.</summary>
[Collection(DatabaseCollection.Name)]
public class SourceTests(DatabaseFixture app)
{
    [Fact]
    public async Task Pasted_text_is_queued_then_generated()
    {
        var (client, bank) = await SignedInAsync();

        var source = await client.StartTextAsync(bank);

        Assert.Contains(source, app.Queue.Queued);
        var queued = await client.GetJsonAsync(Runs.Source(source));
        Assert.Equal("queued", queued.GetProperty("status").GetString());
        Assert.False(queued.TryGetProperty("text", out _));
        Assert.False(queued.TryGetProperty("sentences", out _));
        Assert.False(queued.TryGetProperty("result", out _));

        var done = await app.FinishAsync(client, source);

        Assert.Equal("done", done.GetProperty("status").GetString());
        Assert.Equal("text", done.GetProperty("kind").GetString());
        Assert.Equal("Pasted text", done.GetProperty("label").GetString());
        Assert.Equal(JsonValueKind.Null, done.GetProperty("errorCode").ValueKind);
        Assert.Equal(JsonValueKind.Null, done.GetProperty("draftsSavedAt").ValueKind);
        Assert.False(done.GetProperty("textTruncated").GetBoolean());
        Assert.Equal(Documents.Lesson, done.GetProperty("text").GetString());
        Assert.Equal(
            Documents.Paragraphs,
            done.GetProperty("sentences").EnumerateArray().Select(s => s.GetString()));

        // The result is the generator's, with the sentences beside it rather than inside.
        var result = done.GetProperty("result");
        Assert.Equal(["mode", "questions", "skipped", "stats"], result.EnumerateObject().Select(p => p.Name).Order());
        var first = result.GetProperty("questions")[0];
        Assert.Contains(first.GetProperty("format").GetString(), new[] { "objective", "trueFalse", "enumeration" });
        Assert.Equal("basic", first.GetProperty("origin").GetString());

        var row = await app.SourceRowAsync(source);
        Assert.Matches("^[0-9a-f]{64}$", row!.TextHash);
        Assert.NotNull(row.FinishedAt);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("one two three four five six seven eight nine")]
    public async Task Text_under_ten_words_is_refused(string text)
    {
        var (client, bank) = await SignedInAsync();

        var response = await client.PostAsync(Runs.Start(bank), new { kind = "text", text });

        await Banks.AssertInvalidAsync(response, "text", "text_too_short");
        Assert.Equal(0, await SourceCountAsync(bank));
    }

    [Fact]
    public async Task Ten_words_are_enough()
    {
        var (client, bank) = await SignedInAsync();

        await client.StartTextAsync(bank, "one two three four five six seven eight nine ten");
    }

    [Theory]
    [InlineData("http://localhost")]
    [InlineData("http://localhost:5080/api/health")]
    [InlineData("http://127.0.0.1/")]
    [InlineData("http://2130706433/")]
    [InlineData("http://0.0.0.0/")]
    [InlineData("http://10.1.2.3/")]
    [InlineData("http://172.16.0.1/")]
    [InlineData("http://192.168.1.1")]
    [InlineData("http://169.254.169.254/latest/meta-data/")]
    [InlineData("http://[::1]/")]
    [InlineData("http://[::ffff:127.0.0.1]/")]
    [InlineData("http://[fd00::1]/")]
    public async Task A_private_or_loopback_address_is_refused(string url)
    {
        var (client, bank) = await SignedInAsync();

        var response = await client.PostAsync(Runs.Start(bank), new { kind = "url", url });

        await Banks.AssertInvalidAsync(response, "url", "url_private");
        Assert.Equal(0, await SourceCountAsync(bank));
    }

    [Fact]
    public async Task A_name_that_points_inside_is_refused_too()
    {
        var (client, bank) = await SignedInAsync();
        var host = app.Web.NewHost("93.184.216.34", "10.0.0.7");

        var response = await client.PostAsync(Runs.Start(bank), new { kind = "url", url = $"https://{host}/" });

        await Banks.AssertInvalidAsync(response, "url", "url_private");
    }

    [Theory]
    [InlineData("", "url_invalid")]
    [InlineData("en.wikipedia.org/wiki/Database", "url_invalid")]
    [InlineData("http://", "url_invalid")]
    [InlineData("https://ana:secret@example.com/", "url_invalid")]
    [InlineData("ftp://example.com/notes", "url_scheme")]
    [InlineData("file:///C:/notes.txt", "url_scheme")]
    [InlineData("javascript:alert(1)", "url_scheme")]
    public async Task Only_a_full_web_address_will_do(string url, string code)
    {
        var (client, bank) = await SignedInAsync();

        var response = await client.PostAsync(Runs.Start(bank), new { kind = "url", url });

        await Banks.AssertInvalidAsync(response, "url", code);
    }

    [Fact]
    public async Task A_web_page_gives_its_article()
    {
        var (client, bank) = await SignedInAsync();
        var host = app.Web.NewHost();
        var paragraphs = string.Concat(Documents.Paragraphs.Select(p => $"<p>{p}<sup>[1]</sup> {p.Length} letters.</p>"));
        app.Web.ServeHtml($"https://{host}/plants", Documents.Html($"<h2>How plants eat</h2>{paragraphs}"));

        var done = await app.FinishAsync(client, await client.StartUrlAsync(bank, $"https://{host}/plants"));

        Assert.Equal("done", done.GetProperty("status").GetString());
        Assert.Equal("url", done.GetProperty("kind").GetString());
        Assert.Equal(host, done.GetProperty("label").GetString());
        var text = done.GetProperty("text").GetString()!;
        Assert.Contains("called chlorophyll.", text);
        Assert.DoesNotContain("[1]", text);
        Assert.DoesNotContain("How plants eat", text);
        Assert.DoesNotContain("Home page menu", text);
    }

    [Fact]
    public async Task A_redirect_is_followed_and_names_the_page_that_answered()
    {
        var (client, bank) = await SignedInAsync();
        var first = app.Web.NewHost();
        var second = app.Web.NewHost();
        app.Web.Redirect($"http://{first}/", $"https://{second}/lesson");
        app.Web.ServeHtml($"https://{second}/lesson", Documents.Html($"<p>{Documents.Lesson}</p>"));

        var done = await app.FinishAsync(client, await client.StartUrlAsync(bank, $"http://{first}/"));

        Assert.Equal("done", done.GetProperty("status").GetString());
        Assert.Equal(second, done.GetProperty("label").GetString());
    }

    [Theory]
    [InlineData("http://127.0.0.1/secret")]
    [InlineData("http://192.168.1.1/")]
    [InlineData("http://localhost:5080/api/me")]
    public async Task A_redirect_to_a_private_address_is_refused_and_never_asked_for(string target)
    {
        var (client, bank) = await SignedInAsync();
        var host = app.Web.NewHost();
        app.Web.Redirect($"https://{host}/", target);

        var failed = await app.FinishAsync(client, await client.StartUrlAsync(bank, $"https://{host}/"));

        AssertFailed(failed, "url_private");
        Assert.DoesNotContain(app.Web.Requests, uri => uri.AbsoluteUri == new Uri(target).AbsoluteUri);
    }

    [Theory]
    [InlineData(5, "done")]
    [InlineData(6, "failed")]
    public async Task At_most_five_redirects_are_followed(int redirects, string status)
    {
        var (client, bank) = await SignedInAsync();
        var host = app.Web.NewHost();
        for (var step = 0; step < redirects; step++) app.Web.Redirect($"https://{host}/{step}", $"/{step + 1}");
        app.Web.ServeHtml($"https://{host}/{redirects}", Documents.Html($"<p>{Documents.Lesson}</p>"));

        var finished = await app.FinishAsync(client, await client.StartUrlAsync(bank, $"https://{host}/0"));

        Assert.Equal(status, finished.GetProperty("status").GetString());
        if (status == "failed") Assert.Equal("url_unreachable", finished.GetProperty("errorCode").GetString());
    }

    [Fact]
    public async Task A_page_that_cannot_be_had_fails_in_the_job()
    {
        var (client, bank) = await SignedInAsync();
        var host = app.Web.NewHost();

        var missing = await app.FinishAsync(client, await client.StartUrlAsync(bank, $"https://{host}/nowhere"));
        var unknown = await app.FinishAsync(client, await client.StartUrlAsync(bank, "https://no-such-name.invalid/"));

        AssertFailed(missing, "url_unreachable");
        AssertFailed(unknown, "url_unreachable");
    }

    [Fact]
    public async Task A_page_over_5_MB_is_too_large()
    {
        var (client, bank) = await SignedInAsync();
        var host = app.Web.NewHost();
        app.Web.ServeBytes($"https://{host}/", new byte[5 * 1024 * 1024 + 1], "text/html");

        var failed = await app.FinishAsync(client, await client.StartUrlAsync(bank, $"https://{host}/"));

        AssertFailed(failed, "url_too_large");
    }

    [Fact]
    public async Task A_link_to_something_else_is_unsupported()
    {
        var (client, bank) = await SignedInAsync();
        var host = app.Web.NewHost();
        app.Web.ServeBytes($"https://{host}/cat.png", [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A], "image/png");

        var failed = await app.FinishAsync(client, await client.StartUrlAsync(bank, $"https://{host}/cat.png"));

        AssertFailed(failed, "url_unsupported_type");
    }

    [Theory]
    [InlineData("application/pdf")]
    [InlineData("application/octet-stream")]
    public async Task A_link_to_a_pdf_is_read_as_one(string mediaType)
    {
        var (client, bank) = await SignedInAsync();
        var host = app.Web.NewHost();
        app.Web.ServeBytes($"https://{host}/notes.pdf", Documents.Pdf(Documents.Paragraphs), mediaType);

        var done = await app.FinishAsync(client, await client.StartUrlAsync(bank, $"https://{host}/notes.pdf"));

        Assert.Equal("done", done.GetProperty("status").GetString());
        Assert.Contains("called chlorophyll.", done.GetProperty("text").GetString());
    }

    public static TheoryData<string, byte[]> Files => new()
    {
        { "notes.txt", Runs.Utf8(Documents.Lesson) },
        { "notes.md", Runs.Utf8("# Plants\n\n" + string.Join("\n", Documents.Paragraphs.Select(p => "- **" + p + "**"))) },
        { "Reviewer.PDF", Documents.Pdf(Documents.Paragraphs) },
        { "reviewer.docx", Documents.Docx(Documents.Paragraphs) },
    };

    [Theory]
    [MemberData(nameof(Files))]
    public async Task Each_kind_of_file_is_read(string name, byte[] content)
    {
        var (client, bank) = await SignedInAsync();

        var source = await Runs.StartedAsync(await client.UploadAsync(bank, name, content));

        Assert.True(File.Exists(app.UploadPath(source)));
        var done = await app.FinishAsync(client, source);
        Assert.Equal("done", done.GetProperty("status").GetString());
        Assert.Equal("file", done.GetProperty("kind").GetString());
        Assert.Equal(name, done.GetProperty("label").GetString());
        var text = done.GetProperty("text").GetString()!;
        Assert.Contains("called chlorophyll.", text);
        Assert.DoesNotContain("**", text);
        Assert.NotEmpty(done.GetProperty("result").GetProperty("questions").EnumerateArray());
        Assert.False(File.Exists(app.UploadPath(source)));
    }

    [Fact]
    public async Task A_folder_in_the_file_name_is_dropped()
    {
        var (client, bank) = await SignedInAsync();

        var source = await Runs.StartedAsync(
            await client.UploadAsync(bank, "../../wwwroot/notes.txt", Runs.Utf8(Documents.Lesson)));

        Assert.Equal("notes.txt", (await app.SourceRowAsync(source))!.FileName);
    }

    [Theory]
    [InlineData(10 * 1024 * 1024 + 1)] // just over: the file itself is measured
    [InlineData(12 * 1024 * 1024)]     // well over: the request is turned down before it's read
    public async Task A_file_over_10_MB_is_refused(int size)
    {
        var (client, bank) = await SignedInAsync();
        var content = new byte[size];
        Array.Fill(content, (byte)'a');

        var response = await client.UploadAsync(bank, "huge.txt", content);

        await Banks.AssertInvalidAsync(response, "file", "file_too_large");
        Assert.Equal(0, await SourceCountAsync(bank));
    }

    [Fact]
    public async Task A_file_of_exactly_10_MB_is_accepted()
    {
        var (client, bank) = await SignedInAsync();
        var content = new byte[10 * 1024 * 1024];
        Array.Fill(content, (byte)'a');

        var source = await Runs.StartedAsync(await client.UploadAsync(bank, "big.txt", content));

        File.Delete(app.UploadPath(source));
    }

    public static TheoryData<string, byte[]> WrongFiles => new()
    {
        // Renamed: the name says one thing and the content another.
        { "picture.pdf", [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00] },
        { "picture.txt", [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00] },
        { "notes.docx", Runs.Utf8(Documents.Lesson) },
        { "scan.docx", Documents.Pdf(Documents.Paragraphs) },
        { "report.txt", Documents.Pdf(Documents.Paragraphs) },
        { "report.md", Documents.Docx(Documents.Paragraphs) },
        { "report.pdf", Documents.Docx(Documents.Paragraphs) },
        // Not a kind SmartMock reads at all.
        { "notes.rtf", Runs.Utf8(Documents.Lesson) },
        { "notes", Runs.Utf8(Documents.Lesson) },
        { "program.exe", Runs.Utf8(Documents.Lesson) },
    };

    [Theory]
    [MemberData(nameof(WrongFiles))]
    public async Task A_file_of_the_wrong_type_is_refused(string name, byte[] content)
    {
        var (client, bank) = await SignedInAsync();

        var response = await client.UploadAsync(bank, name, content);

        await Banks.AssertInvalidAsync(response, "file", "file_type");
        Assert.Equal(0, await SourceCountAsync(bank));
    }

    [Fact]
    public async Task An_upload_with_no_file_says_so()
    {
        var (client, bank) = await SignedInAsync();
        var form = new MultipartFormDataContent { { new StringContent("hello"), "note" } };

        var response = await client.PostContentAsync(Runs.Start(bank), form);

        await Banks.AssertInvalidAsync(response, "file", "file_missing");
    }

    public static TheoryData<string, byte[], string> HopelessFiles => new()
    {
        { "scan.pdf", Documents.Pdf([[]]), "no_text_found" },
        { "numbers.txt", Runs.Utf8("1 2 3 4 5 6 7 8 9 10 11 12"), "no_text_found" },
        { "empty.txt", [], "no_text_found" },
        { "broken.pdf", Runs.Utf8("%PDF-1.7\nthis is not really a PDF"), "file_unreadable" },
        { "chat.txt", Runs.Utf8("hi there"), "no_questions" },
    };

    [Theory]
    [MemberData(nameof(HopelessFiles))]
    public async Task A_file_with_nothing_to_use_fails_with_a_reason(string name, byte[] content, string code)
    {
        var (client, bank) = await SignedInAsync();
        var source = await Runs.StartedAsync(await client.UploadAsync(bank, name, content));

        var failed = await app.FinishAsync(client, source);

        AssertFailed(failed, code);
        Assert.False(File.Exists(app.UploadPath(source)));
    }

    [Fact]
    public async Task Anything_else_that_goes_wrong_is_generation_failed()
    {
        var (client, bank) = await SignedInAsync();
        var source = await Runs.StartedAsync(
            await client.UploadAsync(bank, "notes.txt", Runs.Utf8(Documents.Lesson)));
        File.Delete(app.UploadPath(source));

        var failed = await app.FinishAsync(client, source);

        AssertFailed(failed, "generation_failed");
    }

    [Fact]
    public async Task A_job_that_runs_twice_changes_nothing()
    {
        var (client, bank) = await SignedInAsync();
        var source = await client.StartTextAsync(bank);
        await app.RunJobAsync(source);
        var before = await app.SourceRowAsync(source);

        await app.RunJobAsync(source);

        Assert.Equal(before!.FinishedAt, (await app.SourceRowAsync(source))!.FinishedAt);
    }

    [Fact]
    public async Task Long_text_is_cut_and_says_so()
    {
        var (client, bank) = await SignedInAsync();
        var long_ = string.Join(" ", Enumerable.Repeat(Documents.Paragraphs[1], 2000));

        var done = await app.FinishAsync(client, await client.StartTextAsync(bank, long_));

        Assert.True(done.GetProperty("textTruncated").GetBoolean());
        var text = done.GetProperty("text").GetString()!;
        Assert.InRange(text.Length, 90_000, 100_000);
        Assert.StartsWith(Documents.Paragraphs[1], text);
    }

    [Fact]
    public async Task Deleting_the_bank_deletes_its_sources_and_the_job_drops_the_upload()
    {
        var (client, bank) = await SignedInAsync();
        var source = await Runs.StartedAsync(
            await client.UploadAsync(bank, "notes.txt", Runs.Utf8(Documents.Lesson)));

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync(Banks.Bank(bank))).StatusCode);
        await app.RunJobAsync(source);

        Assert.Null(await app.SourceRowAsync(source));
        Assert.False(File.Exists(app.UploadPath(source)));
    }

    [Fact]
    public async Task Another_users_bank_or_source_is_not_found()
    {
        var (owner, bank) = await SignedInAsync();
        var source = await owner.StartTextAsync(bank);
        await app.RunJobAsync(source);
        var (stranger, _) = await SignedInAsync();

        await Banks.AssertNotFoundAsync(
            await stranger.PostAsync(Runs.Start(bank), new { kind = "text", text = Documents.Lesson }));
        await Banks.AssertNotFoundAsync(await stranger.PostAsync(Runs.Start(bank), new { kind = "url", url = "http://localhost" }));
        await Banks.AssertNotFoundAsync(await stranger.UploadAsync(bank, "notes.txt", Runs.Utf8(Documents.Lesson)));
        await Banks.AssertNotFoundAsync(await stranger.Http.GetAsync(Runs.Source(source)));
        await Banks.AssertNotFoundAsync(await stranger.PostAsync(Runs.Drafts(source), new { indexes = new[] { 0 } }));
        Assert.Equal(1, await SourceCountAsync(bank));
    }

    [Fact]
    public async Task Extra_fields_in_the_body_are_ignored()
    {
        var email = ApiClient.NewEmail();
        var client = app.CreateClient();
        await client.RegisterAsync(email);
        var bank = await client.CreateBankAsync();
        var (_, otherBank) = await SignedInAsync();

        var source = await Runs.StartedAsync(await client.PostAsync(Runs.Start(bank), new
        {
            kind = "text",
            text = Documents.Lesson,
            id = 999_999,
            bankId = otherBank,
            userId = Guid.NewGuid(),
            status = "done",
            label = "Someone else's",
        }));

        var row = await app.SourceRowAsync(source);
        Assert.NotEqual(999_999, source);
        Assert.Equal(bank, row!.BankId);
        Assert.Equal(await app.UserIdAsync(email), row.UserId);
        Assert.Equal(Data.SourceState.Queued, row.Status);
        Assert.Equal("Pasted text", row.Label);
    }

    [Fact]
    public async Task Signed_out_gets_401()
    {
        using var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync(Runs.Start(1), new { kind = "text" })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.UploadAsync(1, "notes.txt", [])).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.Http.GetAsync(Runs.Source(1))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync(Runs.Drafts(1), new { })).StatusCode);
    }

    [Fact]
    public async Task Starting_a_run_needs_the_antiforgery_header()
    {
        var (client, bank) = await SignedInAsync();

        var json = await client.PostAsync(Runs.Start(bank), new { kind = "text", text = Documents.Lesson }, withToken: false);
        var file = await client.UploadAsync(bank, "notes.txt", Runs.Utf8(Documents.Lesson), withToken: false);

        Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(json));
        Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(file));
        Assert.Equal(0, await SourceCountAsync(bank));
    }

    [Fact]
    public async Task The_21st_run_in_an_hour_is_turned_away()
    {
        var (client, bank) = await SignedInAsync();
        for (var run = 0; run < 20; run++) await client.StartTextAsync(bank);

        var response = await client.PostAsync(Runs.Start(bank), new { kind = "text", text = Documents.Lesson });

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.Equal("rate_limited", await ApiClient.CodeAsync(response));
        Assert.True(response.Headers.RetryAfter?.Delta > TimeSpan.Zero);

        // Counted by account: someone else on the same address isn't held back.
        var (other, otherBank) = await SignedInAsync();
        await other.StartTextAsync(otherBank);
    }

    private async Task<(ApiClient Client, long Bank)> SignedInAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return (client, await client.CreateBankAsync());
    }

    private Task<int> SourceCountAsync(long bank) => app.QueryAsync(db => db.Sources.CountAsync(s => s.BankId == bank));

    private static void AssertFailed(JsonElement source, string code)
    {
        Assert.Equal("failed", source.GetProperty("status").GetString());
        Assert.Equal(code, source.GetProperty("errorCode").GetString());
        Assert.False(source.TryGetProperty("text", out _));
        Assert.False(source.TryGetProperty("result", out _));
    }
}
