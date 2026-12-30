# Tarayıcıdaki model.js ile fixest, bacondecomp ve did paketlerini aynı veride karşılaştırır.
suppressPackageStartupMessages({library(fixest); library(bacondecomp); library(did)})
d <- read.csv("out/data.csv"); r <- read.csv("out/results.csv"); b <- read.csv("out/bacon.csv")
for (k in r$case) {
  x <- d[d$case == k, ]
  twfe <- coef(feols(y ~ treat | id + year, x))[["treat"]]
  gt <- att_gt("y", "year", "id", "g", data = x, control_group = "notyettreated", bstrap = FALSE, cband = FALSE)
  cs <- aggte(gt, type = "simple", na.rm = TRUE, bstrap = FALSE, cband = FALSE)$overall.att
  capture.output(bd <- bacon(y ~ treat, x, id_var = "id", time_var = "year"))
  mine <- b[b$case == k, ]; mine <- mine[order(mine$weight, mine$est), ]; bd <- bd[order(bd$weight, bd$estimate), ]
  gap <- c(twfe = abs(twfe - r$twfe[r$case == k]), cs = abs(cs - r$cs[r$case == k]),
           bacon = max(abs(sort(mine$weight * mine$est) - sort(bd$weight * bd$estimate)), abs(mine$weight - bd$weight)))
  cat(k, formatC(c(twfe, cs), digits = 4, format = "f"), formatC(gap, digits = 1, format = "e"), "\n")
  stopifnot(gap < 1e-6)
}
cat("model.js, fixest, bacondecomp ve did aynı sonucu veriyor.\n")
