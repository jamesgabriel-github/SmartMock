using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Text;

public class LanguageDetectorTests
{
    // The example sentences in docs/02, and the Taglish one.
    [Theory]
    [InlineData("Ang database ay isang organisadong koleksyon ng datos.")]
    [InlineData("Tinatawag na chlorophyll ang berdeng pigment na sumisipsip ng liwanag.")]
    [InlineData("Normalisasyon ang tawag sa proseso ng pag-aayos ng datos upang mabawasan ang pag-uulit.")]
    [InlineData("Ang mitochondria, na kilala rin bilang powerhouse ng cell, ay gumagawa ng enerhiya.")]
    [InlineData("Ang ibig sabihin ng HTTP ay HyperText Transfer Protocol.")]
    [InlineData("Itinatag ang Komisyon sa Wikang Filipino (KWF) noong 1991.")]
    [InlineData("Si Emilio Aguinaldo ang naging unang Pangulo ng Pilipinas.")]
    [InlineData("Itinatag ni Andres Bonifacio ang Katipunan noong 1892.")]
    [InlineData("Ang tatlong pangunahing bahagi ng plant cell ay ang cell wall, cell membrane, at nucleus.")]
    [InlineData("Isinulat ni José Rizal ang Noli Me Tangere.")]
    [InlineData("Ipinahayag ang kalayaan ng Pilipinas noong Hunyo 12, 1898.")]
    [InlineData("Ang database ay isang organized collection ng data.")]
    public void Filipino_and_Taglish_sentences_get_the_Filipino_rules(string sentence)
    {
        Assert.Equal("fil", TestData.Detector.Detect(sentence));
    }

    [Theory]
    [InlineData("A database is an organized collection of data stored electronically.")]
    [InlineData("José Rizal wrote the novel Noli Me Tangere, which was published in 1887.")]
    [InlineData("Water boils quickly.")]
    [InlineData("Sodium (Na) reacts strongly with water.")]
    [InlineData("Silicon, written Si, conducts some electricity.")]
    [InlineData("")]
    public void English_sentences_and_ones_without_markers_get_the_English_rules(string sentence)
    {
        Assert.Equal("en", TestData.Detector.Detect(sentence));
    }

    [Theory]
    [InlineData("Ang report of the class.", "en")]
    [InlineData("Ang report ng the class.", "fil")]
    public void Filipino_wins_a_tie(string sentence, string expected)
    {
        Assert.Equal(expected, TestData.Detector.Detect(sentence));
    }
}
