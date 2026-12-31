import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError, api } from "../api/client.ts";
import { ASPECTS, CONJUGATIONS, type Difference, GENDERS, type Issue, POS, type Word } from "../api/types.ts";
import { AccentInput } from "../components/AccentInput.tsx";
import { Zaglavlje } from "../components/Zaglavlje.tsx";
import { Razlike } from "../components/Razlike.tsx";
import { Ruski } from "../components/Ruski.tsx";
import { applyOption, parse } from "../lib/accent.ts";
import { useLoad } from "../lib/useLoad.ts";
import { EMPTY, fromWord, join, toInput, type WordForm, withSuggestion } from "../lib/wordForm.ts";
import { ACCENT_STATUS, grammar, NOUN, PAST, PRESENT, presentTitle, type Slot } from "../lib/words.ts";

interface PoljeProps {
  id: string;
  label: string;
  hint?: string;
  issues?: Issue[];
  children: ReactNode;
}

function Polje({ id, label, hint, issues = [], children }: PoljeProps) {
  return (
    <div className="polje">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <p className="sporedno">{hint}</p>}
      <Greske id={id} issues={issues} />
    </div>
  );
}

function Greske({ id, issues }: { id: string; issues: Issue[] }) {
  if (issues.length === 0) return null;
  return (
    <div id={`${id}-greska`} className="greska">
      {[...new Set(issues.map((issue) => issue.message))].map((message) => (
        <p key={message}>{message}</p>
      ))}
    </div>
  );
}

export function UnosReci() {
  const { id } = useParams();
  const { data: word, error } = useLoad(id ?? null, () => api.word(Number(id)));
  if (error)
    return (
      <p className="greska" role="alert">
        {error}
      </p>
    );
  if (id && !word) return null;
  return <Forma id={id} initial={word ? fromWord(word) : EMPTY} />;
}

function Forma({ id, initial }: { id?: string; initial: WordForm }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [unresolved, setUnresolved] = useState<{ word: string; options: string[] }[]>([]);
  const [lessons, setLessons] = useState<{ id: number; title: string }[]>([]);
  const [newLesson, setNewLesson] = useState<string | null>(null);

  const set = (changes: Partial<WordForm>) => {
    setForm((previous) => ({ ...previous, ...changes }));
    setFailure(null);
  };
  const setSlot = (key: string, text: string) => setForm((f) => ({ ...f, forms: { ...f.forms, [key]: text } }));

  useEffect(() => {
    api.lessons().then(setLessons, () => {});
  }, []);

  const typed = parse(form.accented).plain.split("/")[0]!.trim();
  const { data: suggestions } = useLoad(typed || null, () => api.suggest(typed), 300);

  const input = toInput(form, "potvrđeno");
  const { data: check } = useLoad(input && JSON.stringify(input), () => api.check(input!), 300);

  const issues = submitted ? (check?.issues ?? []) : [];
  const of = (field: string) => issues.filter((issue) => issue.field === field);
  // Potvrda izuzetka se nudi čim zatreba, a ne tek posle neuspelog čuvanja.
  const canConfirm = form.exception || check?.issues.some((issue) => issue.can_confirm);

  const save = async (status: Word["status"]) => {
    const data = toInput(form, status);
    setSubmitted(true);
    if (!data) {
      setFailure(new ApiError("Upiši reč i izaberi vrstu reči."));
      return;
    }
    setSaving(true);
    try {
      const saved = await api.save(data, id ? Number(id) : undefined);
      navigate(`/recnik/${saved.id}`);
    } catch (error) {
      setFailure(error as ApiError);
      setSaving(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save("potvrđeno");
  };

  const addAccents = async () => {
    try {
      const result = await api.accentText(form.exampleRu);
      set({ exampleRu: result.text });
      setUnresolved(result.unresolved);
    } catch (error) {
      setFailure(error as ApiError);
    }
  };

  const addLesson = async () => {
    const title = newLesson?.trim();
    if (!title) return;
    try {
      const lesson = await api.addLesson({ title, held_on: form.learnedOn || null });
      setLessons((previous) => [lesson, ...previous]);
      set({ lessonId: String(lesson.id) });
      setNewLesson(null);
    } catch (error) {
      setFailure(error as ApiError);
    }
  };

  const take = ({ field, source }: Difference) => {
    if (field === "accented") set({ accented: join(source) });
    else if (source.length === 0) set({ missing: [...form.missing, field] });
    else
      set({ forms: { ...form.forms, [field]: join(source) }, missing: form.missing.filter((slot) => slot !== field) });
  };

  const formTable = (title: string, slots: Slot[]) => (
    <table className="oblici unos">
      <caption>{title}</caption>
      <tbody>
        {slots.map(({ key, label, russian }) => {
          const missing = form.missing.includes(key);
          return (
            <tr key={key}>
              <th scope="row">
                <label htmlFor={key}>{russian ? <Ruski text={label} /> : label}</label>
              </th>
              <td>
                {!missing && (
                  <AccentInput
                    id={key}
                    value={form.forms[key] ?? ""}
                    onChange={(text) => setSlot(key, text)}
                    invalid={of(key).length > 0}
                    describedBy={`${key}-greska`}
                  />
                )}
                {(missing || !form.forms[key]) && (
                  <label className="kvadratic">
                    <input
                      type="checkbox"
                      checked={missing}
                      onChange={(e) =>
                        set({
                          missing: e.target.checked ? [...form.missing, key] : form.missing.filter((s) => s !== key),
                        })
                      }
                    />
                    ne postoji
                  </label>
                )}
                <Greske id={key} issues={of(key)} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  return (
    <>
      <Zaglavlje nazad={id ? `/recnik/${id}` : "/recnik"}>
        <h1>{id ? "Izmena reči" : "Nova reč"}</h1>
      </Zaglavlje>
      <form className="strana forma" onSubmit={submit} noValidate>
        <Polje
          id="accented"
          label="Ruska reč"
          hint="Upiši reč, pa klikni na naglašeni samoglasnik. Dve ispravne varijante razdvoji kosom crtom."
          issues={of("accented")}
        >
          <AccentInput
            id="accented"
            value={form.accented}
            onChange={(accented) => set({ accented })}
            invalid={of("accented").length > 0}
            describedBy="accented-greska"
            autoFocus={!id}
          />
        </Polje>

        {suggestions && suggestions.length > 0 && (
          <section className="predlozi" aria-label="Nađeno u izvoru">
            {suggestions.map((suggestion, i) => (
              <div key={i}>
                <Ruski text={suggestion.accented} />
                <span className="sporedno">
                  {[suggestion.pos, grammar(suggestion)].filter(Boolean).join(", ")}
                  {suggestion.translation_en && ` (engleski: ${suggestion.translation_en})`}
                </span>
                <button type="button" className="tiho" onClick={() => set(withSuggestion(form, suggestion))}>
                  Popuni iz izvora
                </button>
              </div>
            ))}
          </section>
        )}

        {check && (
          <p className={check.accent_status === "proveren" ? "sporedno" : "upozorenje"} aria-live="polite">
            {ACCENT_STATUS[check.accent_status]}
          </p>
        )}
        {check && <Razlike differences={check.differences} onTake={take} />}

        <div className="red">
          <Polje id="translations" label="Prevod" hint="Više značenja razdvoji zarezom." issues={of("translations")}>
            <input
              id="translations"
              value={form.translations}
              onChange={(e) => set({ translations: e.target.value })}
              aria-describedby="translations-greska"
            />
          </Polje>
          <Polje id="pos" label="Vrsta reči">
            <select id="pos" value={form.pos} onChange={(e) => set({ pos: e.target.value as WordForm["pos"] })}>
              <option value="">Izaberi</option>
              {POS.map((pos) => (
                <option key={pos}>{pos}</option>
              ))}
            </select>
          </Polje>
        </div>

        {form.pos === "glagol" && (
          <>
            <div className="red">
              <Polje id="aspect" label="Vid">
                <select
                  id="aspect"
                  value={form.aspect}
                  onChange={(e) => set({ aspect: e.target.value as WordForm["aspect"] })}
                >
                  <option value="">Nije izabran</option>
                  {ASPECTS.map((aspect) => (
                    <option key={aspect}>{aspect}</option>
                  ))}
                </select>
              </Polje>
              <Polje id="aspect_partner" label="Vidski parnjak" issues={of("aspect_partner")}>
                <AccentInput id="aspect_partner" value={form.partner} onChange={(partner) => set({ partner })} />
              </Polje>
            </div>
            <div className="tabele">
              {formTable(presentTitle(form.aspect, form.accented), PRESENT)}
              {formTable("Prošlo vreme", PAST)}
            </div>
            {form.forms.sg2 && form.forms.pl3 ? (
              <p>
                Po oblicima: {check?.conjugation ? grammar({ ...check, gender: null }) : "konjugacija još nije jasna"}
              </p>
            ) : (
              <Polje
                id="conjugation"
                label="Konjugacija"
                hint="Kad uneseš oblike za ti i oni, određuje se sama."
                issues={of("conjugation")}
              >
                <select
                  id="conjugation"
                  value={form.conjugation}
                  onChange={(e) => set({ conjugation: e.target.value as WordForm["conjugation"] })}
                >
                  <option value="">Izaberi</option>
                  {CONJUGATIONS.map((conjugation) => (
                    <option key={conjugation}>{conjugation}</option>
                  ))}
                </select>
              </Polje>
            )}
          </>
        )}

        {form.pos === "imenica" && (
          <>
            <Polje id="gender" label="Rod" issues={of("gender")}>
              <select
                id="gender"
                value={form.gender}
                onChange={(e) => set({ gender: e.target.value as WordForm["gender"] })}
              >
                <option value="">Izaberi</option>
                {GENDERS.map((gender) => (
                  <option key={gender} value={gender}>
                    {gender === "množina" ? "samo množina" : gender}
                  </option>
                ))}
              </select>
            </Polje>
            {formTable("Oblici", NOUN)}
          </>
        )}

        <Polje id="example_ru" label="Primer na ruskom" issues={of("example_ru")}>
          <AccentInput
            id="example_ru"
            multiline
            value={form.exampleRu}
            onChange={(exampleRu) => set({ exampleRu })}
            invalid={of("example_ru").length > 0}
            describedBy="example_ru-greska"
          />
          {form.exampleRu && (
            <button type="button" className="tiho" onClick={addAccents}>
              Dodaj akcente iz izvora
            </button>
          )}
          {unresolved
            .filter(({ word }) => parse(form.exampleRu).plain.includes(word))
            .map(({ word, options }) => (
              <p key={word} className="izbor">
                <Ruski text={word} />
                {options.length === 0 && ": nema je u izvoru, označi akcenat sam."}
                {options.length > 0 && ": zavisi od značenja, izaberi "}
                {options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className="tiho"
                    onClick={() => {
                      set({ exampleRu: applyOption(form.exampleRu, word, option) });
                      setUnresolved((all) => all.filter((item) => item.word !== word));
                    }}
                  >
                    <Ruski text={option} />
                  </button>
                ))}
              </p>
            ))}
        </Polje>
        <Polje id="example_sr" label="Prevod primera">
          <input id="example_sr" value={form.exampleSr} onChange={(e) => set({ exampleSr: e.target.value })} />
        </Polje>
        <Polje id="note" label="Napomena" hint="Na primer, lažni prijatelj.">
          <input id="note" value={form.note} onChange={(e) => set({ note: e.target.value })} />
        </Polje>

        <div className="red">
          <Polje id="lesson" label="Lekcija" issues={of("lesson_id")}>
            {newLesson === null ? (
              <select
                id="lesson"
                value={form.lessonId}
                onChange={(e) => (e.target.value === "nova" ? setNewLesson("") : set({ lessonId: e.target.value }))}
              >
                <option value="">Bez lekcije</option>
                {lessons.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>
                    {lesson.title}
                  </option>
                ))}
                <option value="nova">Nova lekcija...</option>
              </select>
            ) : (
              <div className="nova-lekcija">
                <input
                  id="lesson"
                  autoFocus
                  placeholder="Naziv lekcije"
                  value={newLesson}
                  onChange={(e) => setNewLesson(e.target.value)}
                />
                <button type="button" className="tiho" onClick={addLesson}>
                  Dodaj lekciju
                </button>
                <button type="button" className="tiho" onClick={() => setNewLesson(null)}>
                  Odustani
                </button>
              </div>
            )}
          </Polje>
          <Polje id="learned_on" label="Datum učenja">
            <input
              id="learned_on"
              type="date"
              value={form.learnedOn}
              onChange={(e) => set({ learnedOn: e.target.value })}
            />
          </Polje>
          <Polje id="source" label="Odakle je reč">
            <select
              id="source"
              value={form.source}
              onChange={(e) => set({ source: e.target.value as WordForm["source"] })}
            >
              <option>ručno</option>
              <option>škola</option>
              <option>lekcija</option>
              <option>priča</option>
              <option>razgovor</option>
            </select>
          </Polje>
        </div>

        {canConfirm && (
          <label className="kvadratic">
            <input type="checkbox" checked={form.exception} onChange={(e) => set({ exception: e.target.checked })} />
            Akcenat je izuzetak od pravila i proverio sam ga
          </label>
        )}

        {failure && (
          <p className="greska" role="alert">
            {failure.message} {failure.wordId && <Link to={`/recnik/${failure.wordId}`}>Otvori postojeću reč</Link>}
          </p>
        )}
        <div className="radnje">
          <button type="submit" className="dugme" disabled={saving}>
            Sačuvaj reč
          </button>
          <button type="button" className="tiho" disabled={saving} onClick={() => save("predlog")}>
            Sačuvaj kao predlog
          </button>
          <Link to={id ? `/recnik/${id}` : "/recnik"} className="tiho">
            Odustani
          </Link>
        </div>
      </form>
    </>
  );
}
