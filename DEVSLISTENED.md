This is a fork of [Spider Simulator](https://github.com/marginsystems/spider-simulator) by Margin Systems, under the MIT licence (see `LICENSE`).

The game is as its author made it, except for two things:

- The build includes `LICENSE.txt`.
- The shared kitchen runs on the [multiplayer SDK of Devs Listened](https://devslistened.tadhglewis.com/multiplayer) instead of Open Web Arcade's server. `src/net/wire.js` is the connection. Everybody who opens the game is in one public kitchen of up to 16, and the next one opens when it is full. Friends who start with **Play with friends** get a private kitchen. Bots hunt along while nobody else is there. The recordings of other players are only on Open Web Arcade.
