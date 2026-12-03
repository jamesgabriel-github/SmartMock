using System.Text.Json.Nodes;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Text;

public class SentenceSplitterTests
{
    [Theory]
    [InlineData("Cells are small. They divide.", "Cells are small.", "They divide.")]
    [InlineData("Is it alive? It is!", "Is it alive?", "It is!")]
    [InlineData("It ended. 1898 was the year.", "It ended.", "1898 was the year.")]
    [InlineData("He said \"stop.\" Then he left.", "He said \"stop.\"", "Then he left.")]
    [InlineData("He left. \"Stop,\" she said.", "He left.", "\"Stop,\" she said.")]
    public void Sentences_end_at_a_stop_before_a_capital_or_a_digit(string text, string first, string second)
    {
        Assert.Equal([first, second], TestData.Splitter.Split(text));
    }

    [Theory]
    [InlineData("It costs 3.5 pesos per use.")]
    [InlineData("The pH is low. so acids form.")]
    public void Other_stops_do_not_split(string text)
    {
        Assert.Equal([text], TestData.Splitter.Split(text));
    }

    [Theory]
    [InlineData("Dr. Jose Rizal wrote it.")]
    [InlineData("Mrs. Santos teaches Science.")]
    [InlineData("Gen. Antonio Luna led the army.")]
    [InlineData("Spain sold it to the U.S. Government officials agreed.")]
    [InlineData("Some metals, e.g. Iron, can rust.")]
    [InlineData("See Fig. 2 for the parts.")]
    public void Abbreviations_do_not_end_a_sentence(string text)
    {
        Assert.Equal([text], TestData.Splitter.Split(text));
    }

    [Theory]
    [InlineData("President Manuel L. Quezon promoted a national language.")]
    [InlineData("J. P. Laurel was born in Batangas.")]
    [InlineData("J.P. Laurel was born in Batangas.")]
    public void Initials_do_not_end_a_sentence(string text)
    {
        Assert.Equal([text], TestData.Splitter.Split(text));
    }

    [Theory]
    [InlineData("Oranges have vitamin C. It helps the body.", "Oranges have vitamin C.", "It helps the body.")]
    [InlineData("The war was World War I. The treaty followed.", "The war was World War I.", "The treaty followed.")]
    [InlineData("They live in Washington D.C. This is the capital.", "They live in Washington D.C.", "This is the capital.")]
    [InlineData("Students chose plan B. 20 people agreed.", "Students chose plan B.", "20 people agreed.")]
    public void A_single_letter_before_a_new_sentence_still_ends_one(string text, string first, string second)
    {
        Assert.Equal([first, second], TestData.Splitter.Split(text));
    }

    [Theory]
    [InlineData("Si Gng. Santos ang guro sa Filipino.")]
    [InlineData("Si G. Reyes ang punong-guro ng paaralan.")]
    [InlineData("Dumalaw sila sa Sto. Tomas noong Linggo.")]
    [InlineData("Basahin ang blg. 3 sa aklat.")]
    public void Filipino_abbreviations_do_not_end_a_sentence(string text)
    {
        Assert.Equal([text], TestData.Splitter.Split(text));
    }

    [Fact]
    public void A_single_letter_before_a_Filipino_opener_ends_a_sentence()
    {
        Assert.Equal(
            ["Mayaman sa bitamina C.", "Ito ay mabuti sa katawan."],
            TestData.Splitter.Split("Mayaman sa bitamina C. Ito ay mabuti sa katawan."));
    }

    [Fact]
    public void A_word_that_only_ends_like_an_abbreviation_still_ends_a_sentence()
    {
        Assert.Equal(["They met at the PGen.", "Santos left."], TestData.Splitter.Split("They met at the PGen. Santos left."));
    }

    [Fact]
    public void A_blank_line_ends_a_sentence()
    {
        Assert.Equal(["Cell parts", "The nucleus holds DNA."], TestData.Splitter.Split("Cell parts\n\nThe nucleus holds DNA."));
    }

    [Fact]
    public void Empty_text_has_no_sentences()
    {
        Assert.Empty(TestData.Splitter.Split(""));
    }

    [Theory]
    [InlineData("biology")]
    [InlineData("history")]
    [InlineData("it")]
    public void The_sample_paragraphs_split_as_expected(string sample)
    {
        var json = JsonNode.Parse(TestData.Docs("sample-output.json"))![sample]!;
        var text = json["request"]!["text"]!.GetValue<string>();
        var result = json["result"]!;

        var sentences = TestData.Splitter.Split(text);

        Assert.Equal(result["stats"]!["sentences"]!.GetValue<int>(), sentences.Count);
        foreach (var question in result["questions"]!.AsArray())
        {
            var source = question!["source"]!;
            Assert.Equal(source["sentence"]!.GetValue<string>(), sentences[source["sentenceIndex"]!.GetValue<int>()]);
        }
    }
}
