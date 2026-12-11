# Handle With Care

Maryland trailed Minnesota by nine points with 54 seconds left in double overtime and still won, 100–99, after Minnesota turned the ball over three times. This project starts from that game and asks what one lost possession is worth across the 2025–26 NCAA women's basketball season.

Live site: https://devwo1f.github.io/handle-with-care/

Made by Abhayraj Singh (University of Maryland) for the Big Ten Academic Alliance Data Viz Championship, Love Data Week 2027.

The page walks through the Maryland–Minnesota game moment by moment, then looks at the whole season. It covers what a turnover costs, includes a short quiz on how safe leads are and a heatmap of every lead at every minute, lets you replay any of the 413 games involving a Big Ten team, and ends with a ball-security table for the conference.

The data is the BTAA Love Data Week 2027 NCAA Women's Basketball Data Set: play-by-play and box scores collected from ESPN by the [SportsDataverse wehoop](https://github.com/sportsdataverse/wehoop) project. Method notes and limitations are at the bottom of the page.

To run it locally, serve this folder with any static web server, for example `python -m http.server`, and open http://localhost:8000.

Fonts are Barlow Condensed and DM Sans (SIL Open Font License; the license files are in `assets/`). Charts are built with [D3](https://d3js.org).
