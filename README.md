# São Paulo mosquito nowcast

**Gathering data: do not rely on these estimates yet.**

Daily estimates of the activity of *Aedes* mosquitoes in São Paulo, Brazil, from the weather and a model of the counts of
two smart traps that ran in four Brazilian cities between 2021 and 2023; they have not been checked against other
data. The site, [labs.mosquitoalert.com/sao-paulo-nowcast](https://labs.mosquitoalert.com/sao-paulo-nowcast/), shows them as
charts and on a map with Mosquito Alert's reports. This repository holds the site's code; every estimate it has
published is in [Mosquito-Alert/sao-paulo-nowcast-data](https://github.com/Mosquito-Alert/sao-paulo-nowcast-data), with a
description of each file and of how the estimates are made. The site is a preview: it is still being built, and its
pages and wording may change.

The estimates adapt the smart-trap model of the article *Nowcasting, Hindcasting, and Forecasting Urban Vector
Mosquitoes for Public Health Decision-Making* (Palmer et al., [preprint](https://doi.org/10.64898/2026.12.19.775505)), developed for Barcelona, to two traps that
each ran a few months in four Brazilian cities, fitted again every morning and run with the ERA5-Land weather record
of São Paulo.

## Licence

The site's own code is under the GNU General Public License v3.0 (`LICENSE`); the data, in
[Mosquito-Alert/sao-paulo-nowcast-data](https://github.com/Mosquito-Alert/sao-paulo-nowcast-data), are under the
[Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) licence. The
libraries in `assets/vendor/` keep their own licences (the files beside them): d3 and Observable Plot (ISC), Leaflet
(BSD 2-Clause).

## How to cite

Palmer JRB, Eritja R, Sanpera-Calbet I, Montalvo T, Encarnação J, Michaelakis A, Molina I, Bartumeus F.
Nowcasting, Hindcasting, and Forecasting Urban Vector Mosquitoes for Public Health Decision-Making. Preprint, bioRxiv: [doi:10.64898/2026.12.19.775505](https://doi.org/10.64898/2026.12.19.775505).
Code: [doi:10.5281/zenodo.24609858](https://doi.org/10.5281/zenodo.24609858).

## Funding

This project has received funding from the European Research Council (ERC) under the European Union’s Horizon 2020
research and innovation programme (Grant agreement No. 853271), and from the European Union's Horizon Europe
programme (E4Warning, 101086640). The content of this website represents the views of the author only and is his
sole responsibility. The European Commission does not accept any responsibility for the use that may be made of the
information it contains.
