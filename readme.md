# Courtside

## Description

Courtside is the start of a basketball management game. You start a new game, which generates 30 fictional players, and browse them in a player database where you can search by name, filter by position and sort by any column. Each game is saved in your browser (localStorage) in one of three save slots.

## Links

- GitHub repository: 
- Deployment: 

## Disclaimer

This is a student project created for educational purposes and is not an official or affiliated website.

## Baseline

To get a quicker start, I copied files from other assignments this semester to use as a baseline.

## Use of AI

I used Claude (Anthropic) during this project. It helped compile and verify the player-name database (see data credits), explained JavaScript concepts, reviewed my code for bugs, and suggested code for the save-storage module, the new-game handler, the table-rendering function, the position filtering, the sorting, the delete-all-saves function and the filter helper functions. The player generator, configuration, page structure, search filtering and the rest of the code were written by me, with Claude's review and hints.

I also used the AI in Figma to make design frames based on my descriptions.

## Data credits

Name pools for the Courtside player generator, grouped by region.

Sources: the CC0 "Popular Names by Country Dataset" (Wikipedia lists, 2023) and names added with AI assistance (Claude). The names were checked against "names-dataset", an open-source Python package with statistics on about 1 million surnames and 700,000 first names, including the countries where each name is most common. Pacific names were checked against web sources.

Players are fictional; regions are a technical grouping only.

## Font credits

The font is Nunito, used under the SIL Open Font License 1.1. The license text is included in `assets/fonts/NunitoOFL.txt`.