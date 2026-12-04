using SmartMock.Generation.Import;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Import;

/// <summary>The answer key, the answers and the flags (docs/07 sections 3.3 to 3.5).</summary>
public class AnswerRuleTests
{
    private static readonly string[] ThreeQuestions =
    [
        "1. What is the largest planet?",
        "a. Earth   b. Jupiter   c. Mars",
        "2. What is the closest planet to the sun?",
        "a. Mercury   b. Venus   c. Mars",
        "3. Which planet has rings?",
        "a. Venus   b. Mars   c. Saturn",
    ];

    private static ImportResult Keyed(params string[] key) => ImportData.Parse([.. ThreeQuestions, .. key]);

    private static IEnumerable<string> Answers(ImportResult result) => result.Questions.Select(q => q.Answer);

    [Theory]
    [InlineData("Answer key")]
    [InlineData("ANSWERS:")]
    [InlineData("Key to Correction")]
    [InlineData("Key")]
    [InlineData("Susi sa Pagwawasto")]
    [InlineData("Mga Sagot")]
    [InlineData("Sagot:")]
    [InlineData("*** ANSWER KEY ***")]
    public void A_heading_starts_the_key(string heading)
    {
        var result = Keyed(heading, "1. b", "2) a", "3-C");

        Assert.Equal(["Jupiter", "Mercury", "Saturn"], Answers(result));
        Assert.True(result.Stats.KeyFound);
        Assert.Equal(3, result.Stats.KeyEntries);
    }

    [Theory]
    [InlineData("1-3. B A C")]
    [InlineData("1-3: B, A, C")]
    [InlineData("1 - 3. BAC")]
    public void A_range_is_read_as_one_entry_each(string range)
    {
        var result = Keyed("Answer key", range);

        Assert.Equal(["Jupiter", "Mercury", "Saturn"], Answers(result));
        Assert.Equal(3, result.Stats.KeyEntries);
    }

    [Fact]
    public void Five_entries_in_a_range()
    {
        var paper = Enumerable.Range(1, 5).SelectMany(n => new[] { $"{n}. What is choice number {n}?", "a. one   b. two   c. three   d. four" });

        var result = ImportData.Parse([.. paper, "Answer key", "1-5. B C A D B"]);

        Assert.Equal(["two", "three", "one", "four", "two"], Answers(result));
    }

    [Fact]
    public void A_table_with_a_number_column_and_an_answer_column()
    {
        var result = Keyed("Answer key", "No.  Answer", "1  B", "2\tA", "3  C");

        Assert.Equal(["Jupiter", "Mercury", "Saturn"], Answers(result));
    }

    [Fact]
    public void A_key_without_a_heading_is_found_at_the_end()
    {
        var result = Keyed("", "1. B  2. A", "3. C");

        Assert.Equal(["Jupiter", "Mercury", "Saturn"], Answers(result));
    }

    [Fact]
    public void Short_questions_are_not_taken_for_a_key()
    {
        var result = ImportData.Parse("1. Largest planet", "2. Smallest planet", "3. Red planet");

        Assert.Equal(3, result.Questions.Count);
        Assert.False(result.Stats.KeyFound);
    }

    [Fact]
    public void Entries_that_match_no_question_are_reported()
    {
        var result = Keyed("Answer key", "1. B 2. A 3. C 4. A 5. B");

        Assert.Equal([4, 5], result.Stats.KeyUnmatched);
        Assert.Equal(5, result.Stats.KeyEntries);
    }

    [Fact]
    public void Part_headers_in_the_key_say_which_part_it_answers()
    {
        var result = ImportData.Parse(
            "Test I",
            "1. What is the largest planet?",
            "Test II",
            "1. What is the closest planet to the sun?",
            "Answer key",
            "Test II",
            "1. Mercury");

        Assert.Equal(["", "Mercury"], Answers(result));
    }

    [Fact]
    public void An_essay_part_without_a_key_is_passed_over()
    {
        var result = ImportData.Parse(
            "Test I",
            "1. What is the largest planet?",
            "Test II. Essay",
            "1. Why is the sky blue?",
            "Test III",
            "1. What is the closest planet to the sun?",
            "Answer key",
            "1. Jupiter",
            "1. Mercury");

        Assert.Equal(["Jupiter", "Mercury"], Answers(result));
        Assert.Empty(result.Stats.KeyUnmatched);
    }

    [Theory]
    [InlineData("0.75")]
    [InlineData("8-10")]
    [InlineData("3/4")]
    [InlineData("km/h")]
    [InlineData("TCP/IP")]
    public void An_answer_with_marks_in_it_stays_whole(string answer)
    {
        var result = ImportData.Parse("1. What is the answer here?", "Answer key", $"1. {answer}");

        var question = Assert.Single(result.Questions);
        Assert.Equal(answer, question.Answer);
        Assert.Empty(question.AcceptedAnswers);
        Assert.Equal(1, result.Stats.KeyEntries);
    }

    [Theory]
    [InlineData("Manila / Maynila", "Manila", "Maynila")]
    [InlineData("Manila/Maynila", "Manila", "Maynila")]
    [InlineData("Manila or Maynila", "Manila", "Maynila")]
    public void Alternates_become_accepted_answers(string written, string answer, string alternate)
    {
        var question = Assert.Single(
            ImportData.Parse("1. What is the capital?", $"Answer: {written}").Questions);

        Assert.Equal(answer, question.Answer);
        Assert.Equal([alternate], question.AcceptedAnswers);
    }

    [Theory]
    [InlineData("Answer: b")]
    [InlineData("Ans - B")]
    [InlineData("Correct answer: (b)")]
    [InlineData("Sagot: b. Jupiter")]
    [InlineData("Answer: jupiter.")]
    public void A_line_under_the_question_gives_its_answer(string line)
    {
        var question = Assert.Single(
            ImportData.Parse("1. What is the largest planet?", "a. Earth", "b. Jupiter", "c. Mars", line).Questions);

        Assert.Equal("Jupiter", question.Answer);
        Assert.Equal("inline", question.AnswerFrom);
    }

    [Fact]
    public void A_number_after_sagot_is_an_answer_and_not_the_key()
    {
        var result = ImportData.Parse(
            "1. Kailan ipinanganak si Rizal?",
            "Sagot: 1861",
            "2. Kailan siya namatay?",
            "Sagot: 1896");

        Assert.Equal(["1861", "1896"], Answers(result));
        Assert.False(result.Stats.KeyFound);
    }

    [Fact]
    public void An_empty_answer_line_for_students_is_ignored()
    {
        var result = ImportData.Parse("1. What is the largest planet?", "Answer: _____", "2. What has rings?", "Sagot:");

        Assert.Equal(2, result.Questions.Count);
        Assert.All(result.Questions, question => Assert.Contains("noAnswer", question.Flags));
    }

    [Fact]
    public void The_line_under_a_question_wins_over_the_answer_before_its_number()
    {
        var question = Assert.Single(ImportData.Parse("cell 1. The basic unit of life.", "Answer: the cell").Questions);

        Assert.Equal("the cell", question.Answer);
    }

    [Theory]
    [InlineData("True 1. The Sun is a star.", "True")]
    [InlineData("Mali 1. Ang araw ay isang planeta.", "False")]
    public void A_true_or_false_answer_makes_the_question_one(string line, string answer)
    {
        var question = Assert.Single(ImportData.Parse(line).Questions);

        Assert.Equal(QuestionFormat.TrueFalse, question.Format);
        Assert.Equal(answer, question.Answer);
    }

    [Fact]
    public void True_and_false_choices_make_a_true_or_false_question()
    {
        var question = Assert.Single(ImportData.Parse("1. The Sun is a star.", "a. True", "b. False", "Answer: a").Questions);

        Assert.Equal(QuestionFormat.TrueFalse, question.Format);
        Assert.Equal("True", question.Answer);
        Assert.Empty(question.WrongOptions);
    }

    [Theory]
    [InlineData("b. *Jupiter")]
    [InlineData("b. Jupiter *")]
    [InlineData("b. Jupiter (correct)")]
    [InlineData("b. Jupiter ✓")]
    [InlineData("*b. Jupiter")]
    [InlineData("* b. Jupiter")]
    [InlineData("*(b) Jupiter")]
    public void A_marked_choice_is_the_answer(string line)
    {
        var question = Assert.Single(
            ImportData.Parse("1. What is the largest planet?", "a. Earth", line, "c. Mars").Questions);

        Assert.Equal("Jupiter", question.Answer);
        Assert.Equal("marked", question.AnswerFrom);
        Assert.Equal(["Earth", "Mars"], question.WrongOptions);
    }

    [Fact]
    public void Two_marked_choices_say_nothing()
    {
        var question = Assert.Single(
            ImportData.Parse("1. What is the largest planet?", "*a. Earth", "*b. Jupiter", "c. Mars").Questions);

        Assert.Equal("", question.Answer);
        Assert.Null(question.AnswerFrom);
        Assert.Equal(["Earth", "Jupiter", "Mars"], question.WrongOptions);
    }

    [Fact]
    public void A_key_that_is_not_a_choice_becomes_the_answer()
    {
        var result = ImportData.Parse(
            "1. What is the largest planet?", "a. Earth", "b. Venus", "c. Mars", "Answer key", "1. Jupiter");

        var question = Assert.Single(result.Questions);
        Assert.Equal("Jupiter", question.Answer);
        Assert.Equal(["Earth", "Venus", "Mars"], question.WrongOptions);
        Assert.Equal(["answerNotInChoices"], question.Flags);
    }

    [Fact]
    public void The_key_wins_over_the_answer_beside_the_question()
    {
        var result = ImportData.Parse(
            "a 1. What is the largest planet?", "a. Earth", "b. Jupiter", "c. Mars", "Answer key", "1. b");

        var question = Assert.Single(result.Questions);
        Assert.Equal("Jupiter", question.Answer);
        Assert.Equal("key", question.AnswerFrom);
        Assert.Equal(["keyConflict"], question.Flags);
    }

    [Fact]
    public void An_enumeration_can_list_its_items_on_separate_lines_of_the_key()
    {
        var result = ImportData.Parse(
            "Test I. Enumeration",
            "1. Give the main island groups.",
            "Answer key",
            "1. Luzon",
            "Visayas",
            "Mindanao");

        Assert.Equal(["Luzon", "Visayas", "Mindanao"], Assert.Single(result.Questions).Items);
    }

    [Fact]
    public void A_comma_inside_a_number_does_not_split_an_item()
    {
        var result = ImportData.Parse(
            "Test I. Enumeration", "1. Give two large numbers.", "Answer key", "1. 20,000,000; 5,000");

        Assert.Equal(["20,000,000", "5,000"], Assert.Single(result.Questions).Items);
    }

    [Fact]
    public void An_enumeration_without_a_key_has_no_items_yet()
    {
        var question = Assert.Single(
            ImportData.Parse("Test I. Enumeration", "1. Give the main island groups.").Questions);

        Assert.Equal(QuestionFormat.Enumeration, question.Format);
        Assert.Empty(question.Items);
        Assert.Equal(["noAnswer"], question.Flags);
    }

    [Theory]
    [InlineData("None of the above")]
    [InlineData("Both A and B")]
    [InlineData("Lahat ng nabanggit")]
    public void A_choice_about_the_choices_is_flagged(string choice)
    {
        var question = Assert.Single(ImportData.Parse("1. Which is right?", "a. Earth", $"b. {choice}").Questions);

        Assert.Contains("refersToChoices", question.Flags);
    }

    [Theory]
    [InlineData("What does the diagram show?")]
    [InlineData("Ano ang nasa larawan?")]
    public void A_prompt_about_a_picture_is_flagged(string prompt) =>
        Assert.Contains("mentionsPicture", Assert.Single(ImportData.Parse($"1. {prompt}").Questions).Flags);
}
