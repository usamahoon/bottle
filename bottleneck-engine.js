/*!
 * PC Bottleneck Guide: component data and calculation engine.
 *
 * Pure functions only (no DOM access), so the same file runs in the browser
 * (exposed as window.BN) and in Node (module.exports) for testing and for
 * regenerating the score tables on methodology.html.
 *
 * Scores are relative indices, not FPS:
 *   cpu.game : gaming throughput index (fastest gaming CPU = 100), based on
 *              CPU-limited (low-resolution) game testing averages.
 *   cpu.mt   : multi-threaded throughput index (fastest = 100), based on
 *              rendering / encoding style all-core workloads.
 *   gpu.score: rasterisation throughput index at 4K (fastest GPU = 100).
 * Last reviewed: 2026-12-08.
 */
(function (root) {
    "use strict";

    var VERSION = "2026-12-08";

    var cpus = [
        // AMD
        { id: "amd_9800x3d", name: "AMD Ryzen 7 9800X3D", brand: "AMD", game: 100, mt: 50 },
        { id: "amd_9950x3d", name: "AMD Ryzen 9 9950X3D", brand: "AMD", game: 98, mt: 98 },
        { id: "amd_7800x3d", name: "AMD Ryzen 7 7800X3D", brand: "AMD", game: 90, mt: 42 },
        { id: "amd_7950x3d", name: "AMD Ryzen 9 7950X3D", brand: "AMD", game: 88, mt: 85 },
        { id: "amd_9950x", name: "AMD Ryzen 9 9950X", brand: "AMD", game: 86, mt: 100 },
        { id: "amd_9900x", name: "AMD Ryzen 9 9900X", brand: "AMD", game: 84, mt: 77 },
        { id: "amd_9700x", name: "AMD Ryzen 7 9700X", brand: "AMD", game: 80, mt: 52 },
        { id: "amd_9600x", name: "AMD Ryzen 5 9600X", brand: "AMD", game: 77, mt: 40 },
        { id: "amd_7900x", name: "AMD Ryzen 9 7900X", brand: "AMD", game: 77, mt: 72 },
        { id: "amd_7700x", name: "AMD Ryzen 7 7700X", brand: "AMD", game: 76, mt: 49 },
        { id: "amd_7600x", name: "AMD Ryzen 5 7600X", brand: "AMD", game: 73, mt: 38 },
        { id: "amd_7600", name: "AMD Ryzen 5 7600", brand: "AMD", game: 71, mt: 36 },
        { id: "amd_5800x3d", name: "AMD Ryzen 7 5800X3D", brand: "AMD", game: 70, mt: 34 },
        { id: "amd_5700x3d", name: "AMD Ryzen 7 5700X3D", brand: "AMD", game: 66, mt: 33 },
        { id: "amd_5950x", name: "AMD Ryzen 9 5950X", brand: "AMD", game: 60, mt: 63 },
        { id: "amd_5600x", name: "AMD Ryzen 5 5600X", brand: "AMD", game: 56, mt: 28 },
        { id: "amd_5600", name: "AMD Ryzen 5 5600", brand: "AMD", game: 54, mt: 27 },
        { id: "amd_3600", name: "AMD Ryzen 5 3600", brand: "AMD", game: 42, mt: 23 },
        { id: "amd_1600", name: "AMD Ryzen 5 1600", brand: "AMD", game: 28, mt: 16 },
        // Intel
        { id: "intel_14900k", name: "Intel Core i9-14900K", brand: "Intel", game: 85, mt: 88 },
        { id: "intel_13900k", name: "Intel Core i9-13900K", brand: "Intel", game: 83, mt: 85 },
        { id: "intel_14700k", name: "Intel Core i7-14700K", brand: "Intel", game: 82, mt: 77 },
        { id: "intel_u9_285k", name: "Intel Core Ultra 9 285K", brand: "Intel", game: 80, mt: 96 },
        { id: "intel_13700k", name: "Intel Core i7-13700K", brand: "Intel", game: 79, mt: 68 },
        { id: "intel_u7_265k", name: "Intel Core Ultra 7 265K", brand: "Intel", game: 78, mt: 80 },
        { id: "intel_14600k", name: "Intel Core i5-14600K", brand: "Intel", game: 76, mt: 56 },
        { id: "intel_13600k", name: "Intel Core i5-13600K", brand: "Intel", game: 74, mt: 52 },
        { id: "intel_u5_245k", name: "Intel Core Ultra 5 245K", brand: "Intel", game: 72, mt: 56 },
        { id: "intel_12900k", name: "Intel Core i9-12900K", brand: "Intel", game: 70, mt: 61 },
        { id: "intel_12700k", name: "Intel Core i7-12700K", brand: "Intel", game: 67, mt: 52 },
        { id: "intel_12600k", name: "Intel Core i5-12600K", brand: "Intel", game: 63, mt: 45 },
        { id: "intel_13400f", name: "Intel Core i5-13400F", brand: "Intel", game: 60, mt: 36 },
        { id: "intel_12400f", name: "Intel Core i5-12400F", brand: "Intel", game: 57, mt: 30 },
        { id: "intel_11400f", name: "Intel Core i5-11400F", brand: "Intel", game: 50, mt: 26 },
        { id: "intel_10100f", name: "Intel Core i3-10100F", brand: "Intel", game: 38, mt: 15 },
        { id: "intel_4790k", name: "Intel Core i7-4790K", brand: "Intel", game: 25, mt: 12 }
    ];

    var gpus = [
        // NVIDIA
        { id: "rtx_5090", name: "NVIDIA GeForce RTX 5090", brand: "NVIDIA", score: 100, vram: 32 },
        { id: "rtx_4090", name: "NVIDIA GeForce RTX 4090", brand: "NVIDIA", score: 77, vram: 24 },
        { id: "rtx_5080", name: "NVIDIA GeForce RTX 5080", brand: "NVIDIA", score: 62, vram: 16 },
        { id: "rtx_4080_super", name: "NVIDIA GeForce RTX 4080 SUPER", brand: "NVIDIA", score: 58, vram: 16 },
        { id: "rtx_4080", name: "NVIDIA GeForce RTX 4080", brand: "NVIDIA", score: 56, vram: 16 },
        { id: "rtx_5070_ti", name: "NVIDIA GeForce RTX 5070 Ti", brand: "NVIDIA", score: 54, vram: 16 },
        { id: "rtx_4070_ti_super", name: "NVIDIA GeForce RTX 4070 Ti SUPER", brand: "NVIDIA", score: 47, vram: 16 },
        { id: "rtx_3090_ti", name: "NVIDIA GeForce RTX 3090 Ti", brand: "NVIDIA", score: 44, vram: 24 },
        { id: "rtx_5070", name: "NVIDIA GeForce RTX 5070", brand: "NVIDIA", score: 43, vram: 12 },
        { id: "rtx_4070_ti", name: "NVIDIA GeForce RTX 4070 Ti", brand: "NVIDIA", score: 42, vram: 12 },
        { id: "rtx_4070_super", name: "NVIDIA GeForce RTX 4070 SUPER", brand: "NVIDIA", score: 40, vram: 12 },
        { id: "rtx_3090", name: "NVIDIA GeForce RTX 3090", brand: "NVIDIA", score: 39, vram: 24 },
        { id: "rtx_3080", name: "NVIDIA GeForce RTX 3080", brand: "NVIDIA", score: 35, vram: 10 },
        { id: "rtx_4070", name: "NVIDIA GeForce RTX 4070", brand: "NVIDIA", score: 34, vram: 12 },
        { id: "rtx_5060_ti_16", name: "NVIDIA GeForce RTX 5060 Ti 16GB", brand: "NVIDIA", score: 30, vram: 16 },
        { id: "rtx_3070", name: "NVIDIA GeForce RTX 3070", brand: "NVIDIA", score: 28, vram: 8 },
        { id: "rtx_4060_ti", name: "NVIDIA GeForce RTX 4060 Ti 8GB", brand: "NVIDIA", score: 26, vram: 8 },
        { id: "rtx_3060_ti", name: "NVIDIA GeForce RTX 3060 Ti", brand: "NVIDIA", score: 25, vram: 8 },
        { id: "rtx_5060", name: "NVIDIA GeForce RTX 5060", brand: "NVIDIA", score: 25, vram: 8 },
        { id: "rtx_4060", name: "NVIDIA GeForce RTX 4060", brand: "NVIDIA", score: 20, vram: 8 },
        { id: "rtx_3060", name: "NVIDIA GeForce RTX 3060 12GB", brand: "NVIDIA", score: 18, vram: 12 },
        { id: "gtx_1660_ti", name: "NVIDIA GeForce GTX 1660 Ti", brand: "NVIDIA", score: 11, vram: 6 },
        { id: "gtx_1060", name: "NVIDIA GeForce GTX 1060 6GB", brand: "NVIDIA", score: 8, vram: 6 },
        { id: "gtx_1050_ti", name: "NVIDIA GeForce GTX 1050 Ti", brand: "NVIDIA", score: 5, vram: 4 },
        // AMD
        { id: "rx_7900_xtx", name: "AMD Radeon RX 7900 XTX", brand: "AMD", score: 58, vram: 24 },
        { id: "rx_9070_xt", name: "AMD Radeon RX 9070 XT", brand: "AMD", score: 55, vram: 16 },
        { id: "rx_7900_xt", name: "AMD Radeon RX 7900 XT", brand: "AMD", score: 49, vram: 20 },
        { id: "rx_9070", name: "AMD Radeon RX 9070", brand: "AMD", score: 48, vram: 16 },
        { id: "rx_7800_xt", name: "AMD Radeon RX 7800 XT", brand: "AMD", score: 37, vram: 16 },
        { id: "rx_6800_xt", name: "AMD Radeon RX 6800 XT", brand: "AMD", score: 36, vram: 16 },
        { id: "rx_7700_xt", name: "AMD Radeon RX 7700 XT", brand: "AMD", score: 31, vram: 12 },
        { id: "rx_9060_xt_16", name: "AMD Radeon RX 9060 XT 16GB", brand: "AMD", score: 28, vram: 16 },
        { id: "rx_7600", name: "AMD Radeon RX 7600", brand: "AMD", score: 19, vram: 8 },
        { id: "rx_6600", name: "AMD Radeon RX 6600", brand: "AMD", score: 16, vram: 8 },
        // Intel
        { id: "arc_b580", name: "Intel Arc B580", brand: "Intel", score: 24, vram: 12 }
    ];

    // How much more GPU throughput is available at each resolution relative
    // to 4K. GPU cost does not scale 1:1 with pixel count (geometry, shadows
    // and post-processing have fixed costs), so the factors are deliberately
    // smaller than the raw pixel ratios (2.25x at 1440p, 4x at 1080p).
    var resolutions = {
        "1080": { key: "1080", label: "1080p", detail: "1920 × 1080", gpuFactor: 2.2 },
        "1440": { key: "1440", label: "1440p", detail: "2560 × 1440", gpuFactor: 1.55 },
        "uw1440": { key: "uw1440", label: "1440p ultrawide", detail: "3440 × 1440", gpuFactor: 1.25 },
        "2160": { key: "2160", label: "4K", detail: "3840 × 2160", gpuFactor: 1.0 }
    };

    var MODEL = {
        cpuK: 2.0,             // calibrates CPU index to the shared throughput scale
        gpuK: 2.2,             // calibrates GPU index to the shared throughput scale
        productivityMtWeight: 0.65, // share of multi-threaded score used for productivity
        balancedBelow: 10,     // % gap regarded as balanced
        severeFrom: 20         // % gap regarded as severe
    };

    var PURPOSES = ["gaming", "productivity", "general"];

    function round1(n) { return Math.round(n * 10) / 10; }

    function findCpu(id) {
        for (var i = 0; i < cpus.length; i++) if (cpus[i].id === id) return cpus[i];
        return null;
    }

    function findGpu(id) {
        for (var i = 0; i < gpus.length; i++) if (gpus[i].id === id) return gpus[i];
        return null;
    }

    function cpuThroughput(cpu, purpose) {
        var w = MODEL.productivityMtWeight;
        var base = purpose === "productivity" ? (1 - w) * cpu.game + w * cpu.mt : cpu.game;
        return base * MODEL.cpuK;
    }

    function gpuThroughput(gpu, resKey) {
        return gpu.score * MODEL.gpuK * resolutions[resKey].gpuFactor;
    }

    function severityOf(pct) {
        if (pct < MODEL.balancedBelow) return "balanced";
        if (pct < MODEL.severeFrom) return "moderate";
        return "severe";
    }

    /**
     * Compare one CPU and GPU. Returns null for any invalid input instead of
     * throwing or producing NaN.
     */
    function analyze(cpuId, gpuId, resKey, purpose) {
        var cpu = findCpu(cpuId);
        var gpu = findGpu(gpuId);
        if (!cpu || !gpu || !resolutions[resKey]) return null;
        if (PURPOSES.indexOf(purpose) === -1) purpose = "gaming";

        var c = cpuThroughput(cpu, purpose);
        var g = gpuThroughput(gpu, resKey);
        if (!(c > 0) || !(g > 0) || !isFinite(c) || !isFinite(g)) return null;

        var limiter = c < g ? "CPU" : "GPU";
        var ratio = Math.min(c, g) / Math.max(c, g); // 0 < ratio <= 1, no division by zero
        var pct = round1((1 - ratio) * 100);
        var severity = severityOf(pct);

        return {
            cpu: cpu,
            gpu: gpu,
            res: resolutions[resKey],
            purpose: purpose,
            cpuThroughput: c,
            gpuThroughput: g,
            limiter: limiter,
            percent: pct,
            severity: severity,
            // Estimated load of each component relative to its own capacity.
            cpuLoad: limiter === "CPU" ? 100 : Math.round(ratio * 100),
            gpuLoad: limiter === "GPU" ? 100 : Math.round(ratio * 100)
        };
    }

    /**
     * Suggest the lowest-tier parts that would bring the pairing into the
     * balanced band. If nothing in the database gets there, return the
     * strongest available options and flag it.
     */
    function suggestUpgrades(cpuId, gpuId, resKey, purpose) {
        var base = analyze(cpuId, gpuId, resKey, purpose);
        if (!base || base.severity === "balanced") return { kind: null, items: [], reachesBalance: true };

        var upgradeCpu = base.limiter === "CPU";
        var pool = upgradeCpu ? cpus : gpus;
        var results = [];
        for (var i = 0; i < pool.length; i++) {
            var part = pool[i];
            var r = upgradeCpu ? analyze(part.id, gpuId, resKey, purpose) : analyze(cpuId, part.id, resKey, purpose);
            var t = upgradeCpu ? r.cpuThroughput : r.gpuThroughput;
            var cur = upgradeCpu ? base.cpuThroughput : base.gpuThroughput;
            if (t > cur) results.push({ part: part, result: r, throughput: t });
        }

        var balanced = results.filter(function (x) { return x.result.severity === "balanced"; });
        balanced.sort(function (a, b) { return a.throughput - b.throughput; });
        if (balanced.length) {
            return { kind: upgradeCpu ? "CPU" : "GPU", items: balanced.slice(0, 3), reachesBalance: true };
        }
        results.sort(function (a, b) { return b.throughput - a.throughput; });
        return { kind: upgradeCpu ? "CPU" : "GPU", items: results.slice(0, 3), reachesBalance: false };
    }

    var api = {
        VERSION: VERSION,
        cpus: cpus,
        gpus: gpus,
        resolutions: resolutions,
        MODEL: MODEL,
        findCpu: findCpu,
        findGpu: findGpu,
        analyze: analyze,
        suggestUpgrades: suggestUpgrades
    };

    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.BN = api;
})(typeof window !== "undefined" ? window : this);
