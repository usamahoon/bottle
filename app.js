/*!
 * PC Bottleneck Guide: page UI.
 * Depends on bottleneck-engine.js (window.BN). All output is written with
 * textContent / DOM nodes, never innerHTML, so component names cannot inject markup.
 */
(function () {
    "use strict";

    var BN = window.BN;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    document.documentElement.classList.add("js");

    function $(id) { return document.getElementById(id); }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    /* ---------- Shared UI: mobile menu, scroll reveal ---------- */

    function initNav() {
        var btn = document.querySelector(".mobile-menu-btn");
        var nav = $("main-nav");
        if (!btn || !nav) return;

        function setOpen(open) {
            nav.classList.toggle("active", open);
            btn.setAttribute("aria-expanded", open ? "true" : "false");
        }

        btn.addEventListener("click", function () {
            setOpen(!nav.classList.contains("active"));
        });
        nav.addEventListener("click", function (e) {
            if (e.target.tagName === "A") setOpen(false);
        });
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape") setOpen(false);
        });
    }

    function initReveal() {
        var items = document.querySelectorAll(".reveal");
        if (!items.length) return;
        if (reduceMotion || !("IntersectionObserver" in window)) {
            items.forEach(function (n) { n.classList.add("visible"); });
            return;
        }
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    observer.unobserve(entry.target);
                }
            });
        }, { rootMargin: "0px 0px -10% 0px", threshold: 0.05 });
        items.forEach(function (n) { observer.observe(n); });
    }

    /* ---------- Calculator ---------- */

    var ui = {};
    var animFrame = null;

    function fillSelect(select, parts, groups) {
        groups.forEach(function (brand) {
            var group = document.createElement("optgroup");
            group.label = brand;
            parts
                .filter(function (p) { return p.brand === brand; })
                .slice()
                .sort(function (a, b) { return (b.game || b.score) - (a.game || a.score); })
                .forEach(function (p) {
                    var opt = document.createElement("option");
                    opt.value = p.id;
                    opt.textContent = p.name;
                    group.appendChild(opt);
                });
            select.appendChild(group);
        });
    }

    function readInputs() {
        return {
            cpu: ui.cpu.value,
            gpu: ui.gpu.value,
            ram: ui.ram.value,
            res: ui.res.value,
            purpose: ui.purpose.value
        };
    }

    function showError(msg) {
        ui.error.textContent = msg;
        ui.error.hidden = !msg;
    }

    function animatePercent(target) {
        if (animFrame) cancelAnimationFrame(animFrame);
        ui.circle.setAttribute("stroke-dasharray", target + ", 100");
        if (reduceMotion) {
            ui.percent.textContent = target + "%";
            return;
        }
        var start = null;
        var duration = 700;
        function step(ts) {
            if (start === null) start = ts;
            var p = Math.min((ts - start) / duration, 1);
            var eased = 1 - Math.pow(1 - p, 3);
            ui.percent.textContent = (p < 1 ? Math.round(target * eased) : target) + "%";
            if (p < 1) animFrame = requestAnimationFrame(step);
        }
        animFrame = requestAnimationFrame(step);
    }

    function resLabel(r) { return r.res.label + " (" + r.res.detail + ")"; }

    function headline(r) {
        if (r.severity === "balanced") return "Well-Matched Pairing";
        var level = r.severity === "severe" ? "Significant" : "Moderate";
        return level + " " + r.limiter + " Bottleneck";
    }

    function diagnosis(r) {
        var cpu = r.cpu.name, gpu = r.gpu.name, res = r.res.label, pct = r.percent;

        if (r.purpose === "productivity") {
            if (r.severity === "balanced") {
                return "For creative and workstation use at " + res + ", the " + cpu + " and " + gpu +
                    " are within " + pct + "% of each other. CPU-heavy work (exports, compiling, CPU rendering) and GPU-accelerated work (viewport, GPU render engines, AI tools) should both run without one part waiting on the other.";
            }
            if (r.limiter === "CPU") {
                return "For workstation tasks, the " + cpu + " is the limiting part: the " + gpu +
                    " has roughly " + pct + "% more throughput than the processor can feed. CPU-based renders, encodes and compiles will set the pace. More cores (and 32GB+ RAM) are the upgrade path.";
            }
            return "For workstation tasks, the " + gpu + " is the limiting part. GPU-accelerated timelines, viewport performance and GPU render engines will be held back while the " + cpu +
                " has about " + pct + "% spare capacity. A GPU with more compute and VRAM is the upgrade path.";
        }

        var prefix = r.purpose === "general" ? "If you game occasionally, " : "";
        var text;
        if (r.severity === "balanced") {
            text = "At " + res + ", the " + cpu + " and " + gpu + " are within " + pct +
                "% of each other, so neither leaves meaningful performance unused. Expect the limit to shift between CPU and GPU from game to game, which is normal. A true 0% result does not exist.";
        } else if (r.limiter === "CPU") {
            text = "At " + res + ", the " + cpu + " will cap your frame rate before the " + gpu +
                " is fully used (estimated GPU load ~" + r.gpuLoad + "%). In CPU-heavy games expect lower 1% lows and less even frame time pacing. " +
                (r.severity === "severe"
                    ? "A faster CPU (and possibly a new platform) is the upgrade that will raise FPS; a faster GPU will not."
                    : "Raising resolution or enabling ray tracing uses the spare GPU capacity at little FPS cost.");
        } else {
            text = "At " + res + ", the " + gpu + " is the limit and the " + cpu + " has about " + pct +
                "% headroom. Being GPU-bound is the preferred state for gaming because frame times stay consistent. " +
                (r.severity === "severe"
                    ? "To raise FPS, upgrade the graphics card, lower demanding settings, or enable DLSS/FSR upscaling."
                    : "DLSS or FSR upscaling, or one lower quality preset, will close most of the gap.");
        }
        if (r.purpose === "general") {
            text = prefix + text.charAt(0).toLowerCase() + text.slice(1) +
                " For browsing, office work and video playback, any pairing in this list is more than sufficient.";
        }
        return text;
    }

    function memoryNotes(r, ram) {
        var notes = [];
        var purpose = r.purpose;
        if (ram === "8") {
            notes.push({
                level: "danger",
                text: purpose === "gaming"
                    ? "8GB of RAM is below the minimum for most current games. Expect stutter and asset streaming hitches regardless of your CPU and GPU. Move to 16GB (2 × 8GB, dual-channel) at minimum."
                    : purpose === "productivity"
                        ? "8GB of RAM will force constant paging to disk in editing, rendering and development tools. 32GB is the realistic target for workstation use."
                        : "8GB is workable for light browsing, but many browser tabs plus background apps will exhaust it. 16GB keeps the system responsive."
            });
        } else if (ram === "16" && purpose === "productivity") {
            notes.push({
                level: "warning",
                text: "16GB is the bare minimum for 4K video editing and 3D work. Large projects will spill into the page file; 32GB or more gives a much smoother workflow."
            });
        } else if (ram === "16" && purpose === "gaming") {
            notes.push({
                level: "info",
                text: "16GB covers most games, though a growing number of recent AAA releases recommend 32GB. Make sure it runs in dual-channel (two sticks) with XMP/EXPO enabled."
            });
        }
        if (purpose !== "general" && r.gpu.vram <= 8 && (r.res.key !== "1080")) {
            notes.push({
                level: "warning",
                text: "The " + r.gpu.name + " has " + r.gpu.vram + "GB of VRAM. At " + r.res.label +
                    (purpose === "productivity"
                        ? " large timelines, high-resolution textures and AI models can exceed VRAM and fall back to much slower system memory."
                        : " some recent games need reduced texture settings to avoid stutter once VRAM fills, independent of the CPU/GPU balance.")
            });
        }
        return notes;
    }

    function renderNotes(notes) {
        ui.notes.textContent = "";
        notes.forEach(function (n) {
            var p = el("p", "note note-" + n.level);
            var strong = el("strong", null, n.level === "info" ? "Note: " : "Warning: ");
            p.appendChild(strong);
            p.appendChild(document.createTextNode(n.text));
            ui.notes.appendChild(p);
        });
        ui.notes.hidden = notes.length === 0;
    }

    function renderBars(r) {
        var color = r.severity === "balanced" ? "var(--success)" : r.severity === "moderate" ? "var(--warning)" : "var(--danger)";
        [["cpu", r.cpuLoad, r.limiter === "CPU"], ["gpu", r.gpuLoad, r.limiter === "GPU"]].forEach(function (row) {
            var bar = ui[row[0] + "Bar"];
            bar.style.background = row[2] ? color : "var(--accent-primary)";
            bar.style.transform = "scaleX(" + row[1] / 100 + ")";
            ui[row[0] + "Val"].textContent = row[1] + "%";
            bar.parentNode.setAttribute("aria-valuenow", String(row[1]));
        });
    }

    function renderResolutionTable(inputs) {
        var tbody = ui.resTable;
        tbody.textContent = "";
        ["1080", "1440", "uw1440", "2160"].forEach(function (key) {
            var r = BN.analyze(inputs.cpu, inputs.gpu, key, inputs.purpose);
            if (!r) return;
            var tr = el("tr");
            if (key === inputs.res) tr.className = "current";
            tr.appendChild(el("td", null, r.res.label + (key === inputs.res ? " (selected)" : "")));
            tr.appendChild(el("td", null, r.severity === "balanced" ? "Balanced" : r.limiter + "-bound"));
            tr.appendChild(el("td", "num", r.percent + "%"));
            tbody.appendChild(tr);
        });
    }

    function renderSuggestions(inputs, r) {
        var box = ui.suggest;
        box.textContent = "";
        var s = BN.suggestUpgrades(inputs.cpu, inputs.gpu, inputs.res, inputs.purpose);
        if (!s.kind || !s.items.length) {
            box.hidden = true;
            return;
        }
        var title = s.reachesBalance
            ? "Lowest-tier " + s.kind + "s that balance this pairing at " + r.res.label + ":"
            : "No " + s.kind + " in our database fully balances this pairing at " + r.res.label + ". Strongest options:";
        box.appendChild(el("h4", null, "Upgrade path"));
        box.appendChild(el("p", null, title));
        var ul = el("ul");
        s.items.forEach(function (item) {
            var li = el("li");
            li.appendChild(el("strong", null, item.part.name));
            li.appendChild(document.createTextNode(" — " + (item.result.severity === "balanced" ? "balanced" : item.result.limiter + "-bound") + ", " + item.result.percent + "%"));
            ul.appendChild(li);
        });
        box.appendChild(ul);
        box.hidden = false;
    }

    function updateUrl(inputs) {
        if (!window.history || !history.replaceState) return;
        var q = new URLSearchParams({ cpu: inputs.cpu, gpu: inputs.gpu, res: inputs.res, ram: inputs.ram, use: inputs.purpose });
        history.replaceState(null, "", "?" + q.toString() + "#calculator");
    }

    function calculate(opts) {
        opts = opts || {};
        var inputs = readInputs();
        if (!inputs.cpu || !inputs.gpu) {
            showError(!inputs.cpu && !inputs.gpu ? "Select both a CPU and a GPU." : !inputs.cpu ? "Select a CPU." : "Select a GPU.");
            (inputs.cpu ? ui.gpu : ui.cpu).focus();
            return;
        }
        var r = BN.analyze(inputs.cpu, inputs.gpu, inputs.res, inputs.purpose);
        if (!r) {
            showError("That combination could not be calculated. Please reselect your parts.");
            return;
        }
        showError("");

        ui.section.hidden = false;
        ui.circle.classList.remove("severe", "moderate", "fine");
        ui.circle.classList.add(r.severity === "balanced" ? "fine" : r.severity);
        ui.title.className = "diag-" + r.severity;
        ui.title.textContent = headline(r);
        ui.summary.textContent = r.cpu.name + " + " + r.gpu.name + " · " + resLabel(r) + " · " +
            (r.purpose === "productivity" ? "Productivity" : r.purpose === "general" ? "General use" : "Gaming");
        ui.text.textContent = diagnosis(r);
        ui.lean.textContent = r.severity === "balanced"
            ? "Slight lean: " + r.limiter + "-bound"
            : r.limiter + " is the limiting component";

        animatePercent(r.percent);
        renderBars(r);
        renderNotes(memoryNotes(r, inputs.ram));
        renderResolutionTable(inputs);
        renderSuggestions(inputs, r);
        if (!opts.silent) updateUrl(inputs);

        if (!opts.silent) {
            ui.section.focus({ preventScroll: true });
            ui.section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        }
    }

    function applyParams(params) {
        var applied = false;
        function setIf(select, value) {
            if (!value) return;
            for (var i = 0; i < select.options.length; i++) {
                if (select.options[i].value === value) {
                    select.value = value;
                    applied = true;
                    return;
                }
            }
        }
        setIf(ui.cpu, params.get("cpu"));
        setIf(ui.gpu, params.get("gpu"));
        setIf(ui.res, params.get("res"));
        setIf(ui.ram, params.get("ram"));
        setIf(ui.purpose, params.get("use"));
        return applied;
    }

    function initCalculator() {
        var form = $("calc-form");
        if (!form || !BN) return;

        ui = {
            cpu: $("cpu-select"), gpu: $("gpu-select"), ram: $("ram-select"),
            res: $("resolution-select"), purpose: $("purpose-select"),
            error: $("form-error"), section: $("results-section"),
            circle: $("bottleneck-circle"), percent: $("bottleneck-percentage"),
            title: $("diagnosis-title"), summary: $("diagnosis-summary"), text: $("diagnosis-text"),
            lean: $("diagnosis-lean"), notes: $("ram-diagnosis"),
            cpuBar: $("cpu-bar"), gpuBar: $("gpu-bar"), cpuVal: $("cpu-util-val"), gpuVal: $("gpu-util-val"),
            resTable: $("res-table-body"), suggest: $("upgrade-suggestions")
        };

        fillSelect(ui.cpu, BN.cpus, ["AMD", "Intel"]);
        fillSelect(ui.gpu, BN.gpus, ["NVIDIA", "AMD", "Intel"]);

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            calculate();
        });
        [ui.cpu, ui.gpu].forEach(function (s) {
            s.addEventListener("change", function () { if (ui.cpu.value && ui.gpu.value) showError(""); });
        });

        // "Test this pairing" buttons on build cards
        document.querySelectorAll("[data-pair-cpu]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                ui.cpu.value = btn.getAttribute("data-pair-cpu");
                ui.gpu.value = btn.getAttribute("data-pair-gpu");
                ui.res.value = btn.getAttribute("data-pair-res") || "1440";
                ui.ram.value = btn.getAttribute("data-pair-ram") || "32";
                ui.purpose.value = "gaming";
                calculate();
            });
        });

        // Shared links (?cpu=...&gpu=...) prefill and show the result immediately.
        if ("URLSearchParams" in window && location.search) {
            var params = new URLSearchParams(location.search);
            if (applyParams(params) && ui.cpu.value && ui.gpu.value) calculate({ silent: true });
        }
    }

    function initYear() {
        document.querySelectorAll("[data-year]").forEach(function (n) {
            n.textContent = String(new Date().getFullYear());
        });
    }

    function init() {
        initNav();
        initCalculator();
        initReveal();
        initYear();
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
