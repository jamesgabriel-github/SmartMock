using SmartMock.Generation.Answers;
using SmartMock.Generation.Detection;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Answers;

public class DistractorPickerTests
{
    private static readonly WordForms Forms = new(TestData.Rules.Languages.En);

    [Fact]
    public void Defined_terms_come_first_then_the_ones_closest_in_length()
    {
        var pool = Pool(AnswerKind.Term, "a very long term", "short", "two words");
        pool.AddStrong(AnswerKind.Term, "defined by a rule");

        Assert.Equal(["defined by a rule", "two words", "short"], Pick(AnswerKind.Term, "cell wall", pool));
    }

    [Theory]
    [InlineData(AnswerKind.Person)]
    [InlineData(AnswerKind.Name)]
    [InlineData(AnswerKind.Title)]
    [InlineData(AnswerKind.AcronymMeaning)]
    public void Options_are_of_the_same_sort_as_the_answer(AnswerKind kind)
    {
        var pool = Pool(kind, "Alpha", "Bravo", "Charlie");
        pool.Add(AnswerKind.Term, "delta");

        Assert.Equal(["Alpha", "Bravo", "Charlie"], Pick(kind, "Echo", pool));
    }

    [Theory]
    [InlineData(AnswerKind.Term)]
    [InlineData(AnswerKind.Person)]
    [InlineData(AnswerKind.Name)]
    [InlineData(AnswerKind.Title)]
    [InlineData(AnswerKind.AcronymMeaning)]
    public void Fewer_than_three_gives_none(AnswerKind kind)
    {
        Assert.Empty(Pick(kind, "echo", Pool(kind, "alpha", "bravo")));
    }

    [Theory]
    [InlineData("wall")] // the answer
    [InlineData("WALL")] // in any letter case
    [InlineData("walls")] // or in the plural
    [InlineData("wáll")] // or with an accent
    [InlineData("cell wall")] // holds the answer
    [InlineData("plant")] // already in the question
    public void An_option_that_gives_the_answer_away_is_left_out(string option)
    {
        var pool = Pool(AnswerKind.Term, option, "nucleus", "membrane", "vacuole");

        Assert.Equal(["nucleus", "membrane", "vacuole"], Pick(AnswerKind.Term, "wall", pool, "A plant has a _____."));
    }

    [Fact]
    public void An_option_inside_the_answer_is_left_out()
    {
        var pool = Pool(AnswerKind.Term, "wall", "nucleus", "membrane", "vacuole");

        Assert.Equal(["nucleus", "membrane", "vacuole"], Pick(AnswerKind.Term, "cell wall", pool));
    }

    [Theory]
    [InlineData("primary key", "primary")]
    [InlineData("primary key", "primary keys")]
    [InlineData("column", "columns")]
    public void No_option_sits_inside_another_or_repeats_it(string first, string second)
    {
        var pool = new TermPool();
        pool.AddStrong(AnswerKind.Term, first);
        pool.Add(AnswerKind.Term, second);
        pool.Add(AnswerKind.Term, "table");
        pool.Add(AnswerKind.Term, "index");

        Assert.Equal([first, "table", "index"], Pick(AnswerKind.Term, "database", pool));
    }

    [Fact]
    public void Another_form_of_the_answer_is_never_a_wrong_option()
    {
        var pool = Pool(AnswerKind.Name, "SQL", "HTTP", "HTML", "CSS");

        var options = Pick(AnswerKind.Name, "Structured Query Language", pool, accepted: ["Structured Query Language", "SQL"]);

        Assert.Equal(["HTTP", "HTML", "CSS"], options);
    }

    [Fact]
    public void A_word_inside_a_longer_word_is_a_different_word()
    {
        var pool = Pool(AnswerKind.Name, "MySQL", "HTTP", "HTML");

        Assert.Equal(["MySQL", "HTTP", "HTML"], Pick(AnswerKind.Name, "SQL", pool));
    }

    [Fact]
    public void Real_years_come_first_and_made_ones_fill_the_gap()
    {
        var pool = Pool(AnswerKind.Year, "1898", "1899");

        Assert.Equal(["1899", "1896", "1901"], Pick(AnswerKind.Year, "1898", pool));
    }

    [Fact]
    public void A_made_year_is_never_a_real_one_again()
    {
        var pool = Pool(AnswerKind.Year, "1896");

        Assert.Equal(["1896", "1901", "1893"], Pick(AnswerKind.Year, "1898", pool));
    }

    [Theory]
    [InlineData("2025", "2023 2020 2026")]
    [InlineData("2026", "2024 2021 2025")]
    [InlineData("2030", "2028 2033 2025")] // the answer is in the future already
    public void Made_years_stay_out_of_the_future(string answer, string expected)
    {
        Assert.Equal(expected.Split(' '), Pick(AnswerKind.Year, answer, new TermPool()));
    }

    [Theory]
    [InlineData("June 12, 1898", "June 12, 1896|June 12, 1901|June 12, 1893")]
    [InlineData("June 1898", "June 1896|June 1901|June 1893")]
    [InlineData("February 29, 1896", "")] // none of the nearby years has one
    public void Made_dates_keep_the_day_and_month(string answer, string expected)
    {
        Assert.Equal(
            expected.Split('|', StringSplitOptions.RemoveEmptyEntries),
            Pick(AnswerKind.Date, answer, new TermPool()));
    }

    [Fact]
    public void Dates_with_a_day_and_without_are_not_mixed()
    {
        var pool = Pool(AnswerKind.Date, "May 1900", "May 1, 1900", "July 1901", "July 4, 1902", "August 1903", "May 2, 1904");

        Assert.Equal(["May 1, 1900", "July 4, 1902", "May 2, 1904"], Pick(AnswerKind.Date, "June 12, 1898", pool));
        Assert.Equal(["May 1900", "July 1901", "August 1903"], Pick(AnswerKind.Date, "June 1898", pool));
    }

    [Theory]
    [InlineData("20 million", "10 million|30 million|40 million")]
    [InlineData("206", "103|309|412")]
    [InlineData("7", "4|11|14")] // whole numbers stay whole
    [InlineData("3.5%", "1.75%|5.25%|7%")]
    [InlineData("1,200", "600|1,800|2,400")]
    [InlineData("800", "400|1,200|1,600")]
    [InlineData("5000", "2500|7500|10000")]
    [InlineData("98%", "49%|74%|25%")] // a percentage stops at 100
    [InlineData("80 percent", "40 percent|60 percent|20 percent")]
    [InlineData("150%", "75%|225%|300%")] // unless it's already over
    [InlineData("1", "")] // 2 and 3 are the only others
    [InlineData("0", "")]
    [InlineData("99999999999999999999999999999999", "")] // too long to work with
    public void Made_numbers_stay_believable(string answer, string expected)
    {
        Assert.Equal(
            expected.Split('|', StringSplitOptions.RemoveEmptyEntries),
            Pick(AnswerKind.Number, answer, new TermPool()));
    }

    [Fact]
    public void Real_numbers_need_the_same_unit()
    {
        var pool = Pool(AnswerKind.Number, "5 billion", "5 million", "7%", "8 million", "9", "11 million");

        Assert.Equal(["5 million", "8 million", "11 million"], Pick(AnswerKind.Number, "20 million", pool));
    }

    [Fact]
    public void The_same_number_written_two_ways_is_offered_once()
    {
        var pool = Pool(AnswerKind.Number, "1000", "1,000", "500", "1,500");

        Assert.Equal(["1000", "500", "1,500"], Pick(AnswerKind.Number, "2,000", pool));
    }

    [Fact]
    public void An_enumeration_has_no_wrong_options()
    {
        Assert.Empty(Pick(AnswerKind.List, "a; b", Pool(AnswerKind.List, "c", "d", "e")));
    }

    private static TermPool Pool(AnswerKind kind, params string[] terms)
    {
        var pool = new TermPool();
        foreach (var term in terms)
        {
            pool.Add(kind, term);
        }

        return pool;
    }

    private static IReadOnlyList<string> Pick(
        AnswerKind kind, string answer, TermPool pool, string prompt = "What is it?", string[]? accepted = null)
    {
        var picker = new DistractorPicker(TestData.Rules, Forms, new MadeUpValues(TestData.Rules, new FixedTime(2026)));
        var candidate = new Candidate
        {
            SentenceIndex = 0,
            Rule = RuleNames.Definition,
            Kind = kind,
            Prompt = prompt,
            Answer = answer,
            Score = 1,
        };

        return picker.Pick(candidate, accepted ?? [answer], pool);
    }
}
