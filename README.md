# Pointe Coupee data center engagement study

A three-stage research demo, built to run on Vercel.

1. **Survey (about 5 minutes).** Demographics, a screener, 5 pictorial conjoint pairs, 9 trade-off questions and a "top worries" question.
2. **Plan page.** A hypothetical proposal tailored to each respondent. Respondents tag sections or selected words as *trust*, *don't trust*, *worries me* or *reassures me*, and can ask questions by typing or speaking. An LLM answers in the developer's voice. Dwell time, scroll depth and expands are also logged.
3. **Researcher conversation (up to 3 minutes).** An ElevenLabs agent plays the developer's community liaison. It is briefed on everything the respondent did in stages 1 and 2 and opens with: "What worries you about this data center plan? Talk me through it." For now it runs as a text chat window; set `STUDY_STAGE3_MODE=voice` to switch to the ElevenLabs agent.

4. **Design session with Sam, an AI planner (up to 3 minutes).** The plan sits on screen with a 10-point budget (`lib/design.ts`). Improvements cost points, downgrades give points back. The respondent or Sam can change settings; Sam uses the `update_design` client tool (voice) or ACTION lines (text). A support slider records how they feel about each version. Agent `agent_4801m9wfjp42e9g92et5dfzgr5dn`, overridable with `STUDY_PLANNER_AGENT_ID`.

Every interaction is saved as one row in a Postgres `events` table, keyed by session.

## Deploy

1. Import this repo in Vercel (New Project, then pick the repo). It needs no build settings.
2. In Vercel, go to **Storage** and add a **Neon Postgres** database to the project. This sets `DATABASE_URL` automatically. The table is created on first use.
3. Add the environment variables below under **Settings → Environment Variables**, then redeploy.

| Variable | What it does | Required |
|---|---|---|
| `ELEVENLABS_AGENT_ID` | **Your agent ID goes here.** Find it in ElevenLabs under Agents, then your agent. | For voice |
| `ELEVENLABS_API_KEY` | Used on the server to get a signed URL. Not needed if the agent is public. | For private agents |
| `STUDY_STAGE3_MODE` | `text` (default) runs Stage 3 as a chat window. Set to `voice` to switch on the ElevenLabs agent. | No |
| `STUDY_ELEVENLABS_AGENT_ID` | Agent ID; takes priority over `ELEVENLABS_AGENT_ID`. | For voice |
| `NEXT_PUBLIC_ELEVENLABS_MODE` | `override` (default) or `variables`. See below. | No |
| `STUDY_CLAUDE_KEY` | Your own Claude key. Takes priority over `ANTHROPIC_API_KEY` (useful if Vercel already injects one). | Recommended |
| `ANTHROPIC_API_KEY` | Claude key (fallback). Answers "Ask about this" questions and runs the Stage 3 chat. | Recommended |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-5-5`. `claude-haiku-5-5` is faster and cheaper. | No |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | Alternative to Claude. Only used if no Anthropic key is set. | No |
| `ADMIN_KEY` | Any long random string. Protects the data export. | For export |
| `NEXT_PUBLIC_COMPLETE_URL` | Panel redirect at the end, e.g. `https://panel.example/complete?id={pid}` | No |

Without the optional keys the whole flow still runs: questions get a holding answer, and stage 3 runs as text with a canned reply.

## ElevenLabs agent setup

An agent already exists: **Dana Fontenot - Pointe Coupee study** (`agent_7201m9tqmmrrfyb8a5v65872ktj5`), voice Leah, overrides on for prompt and first message, 200-second limit. To use it, set `STUDY_ELEVENLABS_AGENT_ID` to that ID and `STUDY_STAGE3_MODE=voice`, then redeploy. The agent is public, so no API key is needed; add `ELEVENLABS_API_KEY` and turn on authentication in ElevenLabs if you want to lock it down.

To set up a new one:

Pick one of two modes.

**`override` (default):** the app sends the whole system prompt and the first message, built from the respondent's answers.
- In the agent, go to **Security** and enable overrides for **System prompt** and **First message**.
- Pick the voice, LLM and turn-taking settings in ElevenLabs as usual.
- Set **Max conversation duration** to about 200 seconds. The app also ends the conversation at 3:00.

**`variables`:** keep your own prompt in ElevenLabs and add these placeholders to it:
- `{{respondent_brief}}`: everything known about this respondent.
- `{{plan_facts}}`: the plan text.
- `{{spokesperson}}`: the name of the spokesperson.

The brief looks like this:

> Their biggest worries: how much water it uses; noise. When choosing between site designs they consistently picked sites further from homes, quieter sites. Strongly held views: this person thinks beating China in AI matters... On the plan page they did NOT trust: Water... Questions they asked: "How do I know it will really be 2 miles away?"

The ElevenLabs conversation ID is logged (`voice_connected` event), so you can pull the audio and ElevenLabs' own transcript later. The app also logs every turn it receives.

## Panel links

Send respondents to `https://<your-app>/?pid=<respondent id>`. The `pid` is stored on every event, and is used in the completion redirect.

## Checking the setup

Open `/api/health?key=ADMIN_KEY`. It reports whether the database is connected, which LLM provider it is using, and the result of a live test call (with the provider's error message if it fails), plus the ElevenLabs settings. Environment variable changes only apply after a redeploy.

## Data

- Sessions: `/api/export?key=ADMIN_KEY&what=sessions&format=csv`
- All events: `/api/export?key=ADMIN_KEY&format=csv`. Add `&session=<id>` for one person.

Useful event types:

| Event | Contents |
|---|---|
| `stage1_complete` | All answers, the conjoint design and the derived signals |
| `conjoint_choice` | One row per task, with the chosen profile and response time |
| `page_shown` | Block order and tailoring scores for the plan page |
| `reaction` / `highlight` / `select_text` | What they tagged, including the exact text |
| `question` / `answer_shown` | Questions asked, whether dictated, and the answer given |
| `dwell_snapshot`, `scroll_depth`, `expand` | Reading behaviour |
| `stage2_complete` | Summary of the plan page, with dwell by block |
| `brief` | The exact brief given to the agent |
| `turn` | Each line of the conversation |

## Editing content

- Questions, conjoint attributes and levels: `lib/survey.ts`
- Plan text and claim blocks: `lib/plan.ts`. The developer is fictional (Bayou Compute Partners).
- Tailoring rules, the brief and the agent prompt: `lib/profile.ts`
- Conjoint illustration: `components/DCPicture.tsx`. Each visual change maps to one attribute.

## Local development

```
npm install
npm run dev
```
