using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Import;

/// <summary>Finding the parts, questions and choices (docs/07 sections 3.1 and 3.2).</summary>
public class QuestionRuleTests
{
    [Theory]
    [InlineData("1. What is the largest planet?")]
    [InlineData("1) What is the largest planet?")]
    [InlineData("(1) What is the largest planet?")]
    [InlineData("Q1. What is the largest planet?")]
    [InlineData("Q1: What is the largest planet?")]
    [InlineData("_____ 1. What is the largest planet?")]
    [InlineData("1.What is the largest planet?")]
    public void A_question_starts_with_its_number(string line)
    {
        var question = Assert.Single(ImportData.Parse(line, "a. Earth", "b. Jupiter").Questions);

        Assert.Equal(1, question.Number);
        Assert.Equal("What is the largest planet?", question.Prompt);
        Assert.Equal(["Earth", "Jupiter"], question.WrongOptions);
    }

    [Theory]
    [InlineData("a. Earth", "b. Jupiter", "c. Mars")]
    [InlineData("a) Earth", "b) Jupiter", "c) Mars")]
    [InlineData("(a) Earth", "(b) Jupiter", "(c) Mars")]
    [InlineData("A. Earth", "B. Jupiter", "C. Mars")]
    [InlineData("(A) Earth", "(B) Jupiter", "(C) Mars")]
    public void Choices_start_with_a_letter(string a, string b, string c)
    {
        var question = Assert.Single(ImportData.Parse("1. What is the largest planet?", a, b, c).Questions);

        Assert.Equal(["Earth", "Jupiter", "Mars"], question.WrongOptions);
    }

    [Theory]
    [InlineData("a. Luzon   b. Visayas   c. Mindanao")]
    [InlineData("a. Luzon\tb. Visayas\tc. Mindanao")]
    [InlineData("a. Luzon b. Visayas c. Mindanao")]
    public void Several_choices_can_share_a_line(string line)
    {
        var question = Assert.Single(ImportData.Parse("1. Which island group is the largest?", line).Questions);

        Assert.Equal(["Luzon", "Visayas", "Mindanao"], question.WrongOptions);
    }

    [Fact]
    public void Choices_can_follow_the_question_on_its_line()
    {
        var question = Assert.Single(
            ImportData.Parse("1. Which island group is the largest?   a. Luzon   b. Visayas").Questions);

        Assert.Equal("Which island group is the largest?", question.Prompt);
        Assert.Equal(["Luzon", "Visayas"], question.WrongOptions);
    }

    [Fact]
    public void Letters_out_of_order_are_not_choices()
    {
        var question = Assert.Single(ImportData.Parse("1. Which vitamin comes from the sun?", "c. is for citrus").Questions);

        Assert.Equal("Which vitamin comes from the sun? c. is for citrus", question.Prompt);
        Assert.Empty(question.WrongOptions);
    }

    [Fact]
    public void A_choice_runs_on_until_a_blank_line()
    {
        var question = Assert.Single(ImportData.Parse(
            "1. What do plants do in sunlight?",
            "a. They make food",
            "from light",
            "b. They sleep",
            "",
            "Good luck!").Questions);

        Assert.Equal(["They make food from light", "They sleep"], question.WrongOptions);
    }

    [Fact]
    public void One_misread_number_doesnt_lose_the_rest()
    {
        var result = ImportData.Parse(
            "1. Which planet is the largest?",
            "a. Earth",
            "b. Jupiter",
            "",
            "ts, Which planet is red?",
            "",
            "3. Which planet has rings?",
            "4. Which planet is closest to the sun?",
            "S. Which planet is the coldest?",
            "6. Which planet do we live on?");

        Assert.Equal([1, 3, 4, 6], result.Questions.Select(question => question.Number));
        Assert.Equal([2, 5], result.Stats.MissingNumbers);
        Assert.Equal(["Earth", "Jupiter"], result.Questions[0].WrongOptions);
    }

    [Fact]
    public void A_misread_first_number_doesnt_lose_the_rest()
    {
        var result = ImportData.Parse("ts, Which planet is red?", "2. Which planet has rings?", "3. Which is largest?");

        Assert.Equal([2, 3], result.Questions.Select(question => question.Number));
        Assert.Equal([1], result.Stats.MissingNumbers);
    }

    [Fact]
    public void A_misread_first_number_of_a_part_doesnt_lose_the_rest()
    {
        var result = ImportData.Parse(
            "Test I. Identification",
            "1. The largest planet",
            "2. The red planet",
            "3. The ringed planet",
            "Test II. Identification",
            "ts, The nearest star",
            "2. The nearest planet");

        Assert.Equal([1, 2, 3, 2], result.Questions.Select(question => question.Number));
        Assert.Equal("Test II. Identification", result.Questions[3].Part);
        Assert.Equal([1], result.Stats.MissingNumbers);
    }

    [Fact]
    public void A_list_inside_a_question_isnt_taken_for_a_skipped_number()
    {
        var result = ImportData.Parse(
            "1. Which of these comes last?",
            "3. the third step",
            "2. Which planet is red?",
            "3. Which planet has rings?");

        Assert.Equal([1, 2, 3], result.Questions.Select(question => question.Number));
        Assert.Equal("Which of these comes last? 3. the third step", result.Questions[0].Prompt);
        Assert.Empty(result.Stats.MissingNumbers);
    }

    [Fact]
    public void The_next_part_doesnt_hide_a_misread_number()
    {
        var result = ImportData.Parse(
            "Test I. Identification",
            "1. The largest planet",
            "3. The ringed planet",
            "Test II. Identification",
            "1. The nearest star",
            "2. The nearest planet");

        Assert.Equal([1, 3, 1, 2], result.Questions.Select(question => question.Number));
        Assert.Equal([2], result.Stats.MissingNumbers);
    }

    [Fact]
    public void Two_misread_numbers_in_a_row_end_the_numbering()
    {
        var result = ImportData.Parse("1. The largest planet", "4. The ringed planet", "5. The nearest planet");

        Assert.Equal([1], result.Questions.Select(question => question.Number));
        Assert.Empty(result.Stats.MissingNumbers);
    }

    [Fact]
    public void Choices_of_two_misread_numbers_in_a_row_are_pointed_out()
    {
        var result = ImportData.Parse(
            "1. Which planet is the largest?",
            "a) Earth  b) Jupiter",
            "",
            "ts, Which planet is red?",
            "",
            "a) Mars  b) Venus",
            "S. Which planet has rings?",
            "a) Saturn  b) Earth",
            "4. Which planet is the coldest?",
            "a) Neptune  b) Mercury");

        Assert.Equal([1], result.Questions.Select(question => question.Number));
        Assert.Empty(result.Stats.MissingNumbers);
        Assert.Equal([1], result.Stats.LooseChoicesAfter);
    }

    [Theory]
    [InlineData("1l, Which planet is red?", "a) Mars  b) Venus")]
    [InlineData("1l, Which planet is red?", "", "A. Mars", "B. Venus")]
    [InlineData("1l, Which planet is red? a) Mars  b) Venus")]
    [InlineData("1l, Pick the red planet  a) Mars b) Venus")]
    public void Choices_of_a_misread_last_number_are_pointed_out(params string[] last)
    {
        var result = ImportData.Parse(["1. Which planet is the largest?", "a) Earth", "b) Jupiter", .. last]);

        Assert.Single(result.Questions);
        Assert.Equal([1], result.Stats.LooseChoicesAfter);
    }

    [Fact]
    public void A_passed_over_number_says_enough()
    {
        var result = ImportData.Parse(
            "1. Which planet is the largest?",
            "a) Earth  b) Jupiter",
            "",
            "L. Which planet is red?",
            "",
            "a) Mars  b) Venus",
            "3. Which planet has rings?",
            "a) Saturn  b) Earth");

        Assert.Equal([2], result.Stats.MissingNumbers);
        Assert.Empty(result.Stats.LooseChoicesAfter);
    }

    [Theory]
    [InlineData("A. Santos")]
    [InlineData("Compare parts a) and b) of your notes")]
    [InlineData("Time is up. a) is not a set")]
    public void One_letter_under_the_choices_isnt_another_set(string line)
    {
        var result = ImportData.Parse("1. Which planet is the largest?", "a) Earth", "b) Jupiter", "", line);

        Assert.Empty(result.Stats.LooseChoicesAfter);
    }

    [Fact]
    public void A_number_out_of_order_is_text()
    {
        var question = Assert.Single(ImportData.Parse(
            "1. Rizal was shot in",
            "1990. That year is wrong, so which is right?",
            "7. seven reasons").Questions);

        Assert.Equal("Rizal was shot in 1990. That year is wrong, so which is right? 7. seven reasons", question.Prompt);
    }

    [Fact]
    public void A_list_inside_a_question_does_not_split_it()
    {
        var result = ImportData.Parse(
            "1. Put these in order, then answer.",
            "2. What comes first?",
            "1. egg",
            "3. What comes last?");

        Assert.Equal([1, 2, 3], result.Questions.Select(question => question.Number));
        Assert.Equal("What comes first? 1. egg", result.Questions[1].Prompt);
    }

    // Gab, 2026-12-04: numbering starts again after a part header, a directions line or a line naming a part type.
    [Theory]
    [InlineData("Test II")]
    [InlineData("Part 2")]
    [InlineData("Pagsusulit 2")]
    [InlineData("Section B: Short answers")]
    [InlineData("II. IDENTIFICATION")]
    [InlineData("II. Identification")]
    [InlineData("IDENTIFICATION")]
    [InlineData("True or False:")]
    [InlineData("Matching Type Questions")]
    [InlineData("Directions: Answer each question.")]
    [InlineData("Panuto: Sagutin ang bawat tanong.")]
    public void Numbering_can_start_again(string between)
    {
        var result = ImportData.Parse(
            "1. What is the largest planet?",
            "2. What is the smallest planet?",
            between,
            "1. What is the closest star?");

        var found = result.Questions.Select(q => q.Number).Concat(result.Skipped.Select(s => s.Number));
        Assert.Equal([1, 2, 1], found);
    }

    [Theory]
    [InlineData("Answer the following.")]
    [InlineData("Explain why this happens.")]
    [InlineData("choose one of these")]
    public void An_ordinary_line_does_not_start_the_numbering_again(string between)
    {
        var result = ImportData.Parse(
            "1. What is the largest planet?",
            "2. What is the smallest planet?",
            between,
            "1. a note in the text");

        Assert.Equal(2, result.Questions.Count);
    }

    [Fact]
    public void Numbering_can_carry_on_into_the_next_part()
    {
        var result = ImportData.Parse(
            "Test I",
            "1. The sun is a star.",
            "Test II. Identification",
            "2. What is the closest planet to the sun?");

        Assert.Equal([1, 2], result.Questions.Select(question => question.Number));
        Assert.Equal("Test II. Identification", result.Questions[1].Part);
        Assert.Equal(2, result.Stats.Parts);
    }

    [Fact]
    public void A_title_with_a_part_type_word_in_it_does_not_set_the_papers_type()
    {
        var question = Assert.Single(ImportData.Parse("HOW TO CHOOSE AN ESSAY TOPIC", "1. What is a thesis?").Questions);

        Assert.Equal("", question.Part);
    }

    [Fact]
    public void Under_a_header_any_line_before_the_first_question_tells_its_type()
    {
        var result = ImportData.Parse("Test II", "Explain each of these in your own words.", "1. Why do leaves fall?");

        Assert.Equal("essay", Assert.Single(result.Skipped).Reason);
    }

    [Theory]
    [InlineData("1. The _______ is the powerhouse of the cell.", "The _____ is the powerhouse of the cell.")]
    [InlineData("1. Water boils at __ degrees.", "Water boils at _____ degrees.")]
    public void A_blank_becomes_five_underscores(string line, string prompt) =>
        Assert.Equal(prompt, Assert.Single(ImportData.Parse(line).Questions).Prompt);

    [Fact]
    public void A_long_prompt_is_skipped()
    {
        var result = ImportData.Parse("1. " + new string('a', 1001));

        Assert.Empty(result.Questions);
        Assert.Equal("tooLong", Assert.Single(result.Skipped).Reason);
    }

    [Fact]
    public void A_number_with_no_text_is_skipped()
    {
        var result = ImportData.Parse("1.", "a. Earth", "b. Mars", "2. What is the largest planet?");

        Assert.Equal("noPrompt", Assert.Single(result.Skipped).Reason);
        Assert.Equal(2, Assert.Single(result.Questions).Number);
    }

    [Fact]
    public void Questions_past_the_limit_are_cut()
    {
        var paper = string.Join('\n', Enumerable.Range(1, 5).Select(n => $"{n}. What is number {n}?"));

        var result = ImportData.Parser.Parse(paper, fromPhoto: false, maxQuestions: 3);

        Assert.Equal(3, result.Questions.Count);
        Assert.Equal(3, result.Stats.Found);
        Assert.True(result.Stats.Truncated);
    }

    [Theory]
    [InlineData("")]
    [InlineData("Just a paragraph of notes with no numbered questions in it at all.")]
    public void Text_without_numbered_questions_gives_none(string text) =>
        Assert.Empty(ImportData.Parser.Parse(text, fromPhoto: false, ImportData.MaxQuestions).Questions);

    [Fact]
    public void Text_from_a_photo_is_flagged()
    {
        var result = ImportData.Parser.Parse("1. What is the largest planet?", fromPhoto: true, ImportData.MaxQuestions);

        Assert.Contains("fromPhoto", Assert.Single(result.Questions).Flags);
    }

    [Fact]
    public void Curly_quotes_and_invisible_characters_are_cleaned()
    {
        var question = Assert.Single(ImportData.Parse("1.​ What is the plant’s “food”?").Questions);

        Assert.Equal("What is the plant's \"food\"?", question.Prompt);
    }
}
