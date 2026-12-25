from quilldex.markup import natural_name, read_work, typography


def test_metadata_is_read_from_the_header(book):
    work = read_work("dom", book("<powiesc><akap>Tekst.</akap></powiesc>"))
    assert work.title == "Dom nad rzeką"
    assert work.authors == ["Maria Kowalska"]
    assert work.epoch == "Pozytywizm"
    assert work.genre == "Powieść"
    assert work.parent == "cykl"
    assert work.language == "pol"


def test_prose_loses_line_breaks_and_gets_real_punctuation(book):
    work = read_work("dom", book('<powiesc><akap>--- ,,Idź\n  stąd" --- rzekł.</akap></powiesc>'))
    assert [unit.text for unit in work.units] == ["— „Idź stąd” — rzekł."]


def test_verse_keeps_its_lines(book):
    work = read_work("dom", book("<wiersz><strofa>Pierwszy wers/\ndrugi wers/\ntrzeci</strofa></wiersz>"))
    assert work.units[0].text == "Pierwszy wers\ndrugi wers\ntrzeci"
    assert work.units[0].verse


def test_footnotes_leave_the_text_but_stay_attached_to_their_word(book):
    note = "<pe><slowo_obce>kaftan</slowo_obce> --- okrycie.</pe>"
    content = f"<powiesc><akap>Wziął kaftan{note} i wyszedł.</akap></powiesc>"
    unit = read_work("dom", book(content)).units[0]
    assert unit.text == "Wziął kaftan i wyszedł."
    note = unit.notes[0]
    assert (note.word, note.meaning) == ("kaftan", "okrycie.")
    assert unit.text[: note.offset].endswith("kaftan")


def test_motifs_know_where_they_begin_and_end(book):
    content = (
        '<powiesc><akap>Wstęp. <begin id="b1"/><motyw id="m1">Miłość, Zazdrość</motyw>Kochał ją.</akap>'
        '<akap>Bardzo.<end id="e1"/> Koniec.</akap></powiesc>'
    )
    themes = read_work("dom", book(content)).themes
    assert [theme.name for theme in themes] == ["Miłość", "Zazdrość"]
    assert themes[0].start == (0, 7)
    assert themes[0].end == (1, 7)


def test_headings_build_a_path_and_reset_the_lower_levels(book):
    content = (
        "<powiesc><naglowek_czesc>Tom pierwszy</naglowek_czesc>"
        "<naglowek_rozdzial>I. Powrót</naglowek_rozdzial><akap>A.</akap>"
        "<naglowek_czesc>Tom drugi</naglowek_czesc><akap>B.</akap></powiesc>"
    )
    work = read_work("dom", book(content))
    assert work.headings == ["", "Tom pierwszy", "Tom pierwszy · I. Powrót", "Tom drugi"]
    assert [work.headings[unit.section] for unit in work.units] == ["Tom pierwszy · I. Powrót", "Tom drugi"]


def test_speakers_are_kept_and_stage_directions_have_none(book):
    content = (
        "<dramat_wspolczesny><naglowek_osoba>ANNA</naglowek_osoba>"
        "<kwestia><akap>Dokąd idziesz?</akap></kwestia>"
        "<didaskalia>wychodzi</didaskalia></dramat_wspolczesny>"
    )
    units = read_work("dom", book(content)).units
    assert [(unit.speaker, unit.text) for unit in units] == [("ANNA", "Dokąd idziesz?"), ("", "wychodzi")]


def test_names_and_typography():
    assert natural_name("Mickiewicz, Adam") == "Adam Mickiewicz"
    assert natural_name("Homer") == "Homer"
    assert typography("<<a>> -- b\u00adc") == "«a» – bc"
