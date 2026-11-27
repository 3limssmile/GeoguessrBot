# GeoguessrBot

Discord bot that handled sign-ups for a GeoGuessr tournament on a Polish community server.

Players click a button, pick a partner (or themselves), enter their GeoGuessr nick and profile link, and the application lands in a moderator channel with Accept and Reject buttons. Accepted players get the participant role. People who only want to watch can take the viewer role and apply later from a separate panel.

## How it works

- **Panels:** `npm run setup-panels` posts the sign-up and viewer panels once, then exits.
- **Sign-up flow:** button, user select for the partner, modal with nick and profile link. The link is checked against `https://www.geoguessr.com/user/`.
- **Review:** applications are posted to the moderator channel. Accept or Reject updates the player in MongoDB and assigns the role.
- **State:** one `Player` document per Discord user (status, partner preference, team).

## Stack

TypeScript, discord.js 14, MongoDB with Mongoose. Deployed as a Heroku worker (`Procfile`).

## Running

```sh
npm install
npm run dev
```

Create a `.env` file:

```text
BOT_TOKEN=
MONGODB=
CHANNEL_ZAPISY_ID=
CHANNEL_WIDZOWIE_ID=
CHANNEL_PANEL_MODERATORA_ID=
ROLE_UCZESTNIK_ID=
ROLE_WIDZ_ID=
```

`npm run build` compiles to `dist/`, `npm start` runs the compiled bot.

The bot's messages are in Polish.