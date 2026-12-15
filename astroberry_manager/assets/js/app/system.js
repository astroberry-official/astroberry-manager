/*
 Copyright(c) 2026 Radek Kaczorek  <rkaczorek AT gmail DOT com>

 This library is part of Astroberry OS and Astroberry Manager
 https://github.com/astroberry-official/astroberry-os
 https://github.com/astroberry-official/astroberry-manager

 This library is free software; you can redistribute it and/or
 modify it under the terms of the GNU Library General Public
 License version 3 as published by the Free Software Foundation.

 This library is distributed in the hope that it will be useful,
 but WITHOUT ANY WARRANTY; without even the implied warranty of
 MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU
 Library General Public License for more details.

 You should have received a copy of the GNU Library General Public License
 along with this library; see the file COPYING.LIB.  If not, write to
 the Free Software Foundation, Inc., 51 Franklin Street, Fifth Floor,
 Boston, MA 02110-1301, USA.
*/

import { systemLocationTime } from "./celestial.js";
import { getData, setData, syslogPrint } from "./helpers.js";
import { socket } from "./sockets.js";

function updateSystem(data) {
    if (data === undefined || data === null)
        return;

    $("#sysmon-resource-ui_version").html(data.release_info.ui_version);
    $("#sysmon-resource-os_version").html(data.release_info.os_version);
    $("#sysmon-resource-indi_version").html(data.release_info.indi_version);
    $("#sysmon-resource-kstars_version").html(data.release_info.kstars_version);
    $("#sysmon-resource-phd2_version").html(data.release_info.phd2_version);

    // $("#sysmon-resource-name").html(data.kernel_info.node_name);
    $("#sysmon-resource-system").html(data.kernel_info.system_name + " " + data.kernel_info.machine);
    $("#sysmon-resource-kernel").html(data.kernel_info.kernel_version);
    $("#sysmon-resource-cpu").html(data.cpu_info.physical_cores + "/" + data.cpu_info.total_cores + " @" + data.cpu_info.processor_speed.toFixed(0) + "MHz");
    $("#sysmon-resource-cpuusage").html(data.cpu_info.total_cpu_usage + "%")
    $("#sysmon-resource-uptime").html(data.system_uptime.uptime);
    $("#sysmon-resource-load").html(data.load_average.load_average_1.toFixed(2) + " / " + data.load_average.load_average_5.toFixed(2) + " / " + data.load_average.load_average_15.toFixed(2));
    $("#sysmon-resource-model").html(data.model_info.version);

    $("#sysmon-resource-memtot").html(data.memory_info.total_memory.toFixed(2));
    $("#sysmon-resource-memavail").html(data.memory_info.available_memory.toFixed(2));
    $("#sysmon-resource-memused").html(data.memory_info.used_memory.toFixed(2) + " (" + data.memory_info.memory_percentage + "%)");

    $("#sysmon-resource-disktot").html(data.disk_info['/'].total_space.toFixed(2) + " GB");
    $("#sysmon-resource-diskavail").html(data.disk_info['/'].free_space.toFixed(2) + " GB");
    $("#sysmon-resource-diskused").html(data.disk_info['/'].used_space.toFixed(2) + " GB (" + data.disk_info['/'].usage_percentage + "%)");

    // decorations
    if (data.cpu_info.total_cpu_usage > 80) { // CPU Usage
        $("#sysmon-resource-cpuusage").prev().css({ background: '#ff3300' });
    } else if (data.cpu_info.total_cpu_usage > 60) {
        $("#sysmon-resource-cpuusage").prev().css({ background: '#f08c00' });
    } else {
        $("#sysmon-resource-cpuusage").prev().css({ background: '#333' });
    }

    if (data.memory_info.memory_percentage > 80) { // Memory Usage
        $("#sysmon-resource-memused").prev().css({ background: '#ff3300' });
    } else if (data.memory_info.memory_percentage > 60) {
        $("#sysmon-resource-memused").prev().css({ background: '#f08c00' });
    } else {
        $("#sysmon-resource-memused").prev().css({ background: '#333' });
    }

    if (data.disk_info['/'].usage_percentage > 80) { // Disk Usage
        $("#sysmon-resource-diskused").prev().css({ background: '#ff3300' });
    } else if (data.disk_info['/'].usage_percentage > 60) {
        $("#sysmon-resource-diskused").prev().css({ background: '#f08c00' });
    } else {
        $("#sysmon-resource-diskused").prev().css({ background: '#333' });
    }
}

/* ================================================================== */
/*                             EVENTS
/* ================================================================== */

function systemEvents() {
    // load config from cookies
    if (getData("config")) {
        var config = JSON.parse(getData("config"));

        if (config.telescope_coords !== undefined && config.telescope_coords !== null)
            $('#telescope_coordinates_enable').prop("checked", config.telescope_coords);
        if (config.chart_coords !== undefined && config.chart_coords !== null)
            $('#starchart_coordinates_enable').prop("checked", config.chart_coords);
        if (config.timeloc !== undefined && config.timeloc !== null)
            $('#timeloc_enable').prop("checked", config.timeloc);
        if (config.target_coords !== undefined && config.target_coords !== null) {
            $('#target_enable').prop("checked", config.target_coords);
            $('#target_autohide').attr("disabled", !config.target_coords);
        }
        if (config.target_autohide !== undefined && config.target_autohide !== null)
            $('#target_autohide').prop("checked", config.target_autohide);
        if (config.use_system_loctime !== undefined && config.use_system_loctime !== null)
            $('#system_timeloc').prop("checked", config.use_system_loctime);
        if (config.enable_leds !== undefined && config.enable_leds !== null)
            $('#leds_enable').prop("checked", config.enable_leds);
    } else { // defaults
        $('#telescope_coordinates_enable').prop("checked", true);
        $('#starchart_coordinates_enable').prop("checked", true);
        $('#target_enable').prop("checked", true);
        $('#target_autohide').prop("checked", true);
        $('#timeloc_enable').prop("checked", true);
        $('#system_timeloc').prop("checked", true);
        $('#leds_enable').prop("checked", true);
    }

    $("#_system-status").on("click", function () {
        toggleStatus();
    });

    $("#_system-events").on("click", function () {
        toggleEvents();
    });

    $("#_system-settings").on("click", function () {
        toggleSettings();
    });

    $("#system-logout").on("click", function () {
        window.open('/logout', '_self');
    });

    $("#system-update").on("click", function () {
        systemUpdate();
    });

    $("#system-backup").on("click", function () {
        systemBackup();
    });

    $("#system-restore").on("click", function () {
        systemRestore();
    });

    $("#system-restart").on("click", function () {
        systemRestart();
    });

    $("#system-shutdown").on("click", function () {
        systemShutdown();
    });

    $("#telescope_coordinates_enable").on("change", function () {
        if ($('#telescope_coordinates_enable').is(':checked')) {
            $("#celestial-map-telescope-coords").show();
            setData("config", JSON.stringify({ "telescope_coords": true }));
        } else {
            $("#celestial-map-telescope-coords").hide();
            setData("config", JSON.stringify({ "telescope_coords": false }));
        }
    });

    $("#starchart_coordinates_enable").on("change", function () {
        if ($('#starchart_coordinates_enable').is(':checked')) {
            $("#celestial-map-coords").show();
            setData("config", JSON.stringify({ "chart_coords": true }));
        } else {
            $("#celestial-map-coords").hide();
            setData("config", JSON.stringify({ "chart_coords": false }));
        }
    });

    $("#timeloc_enable").on("change", function () {
        if ($('#timeloc_enable').is(':checked')) {
            $("#celestial-map-timeloc").show();
            setData("config", JSON.stringify({ "timeloc": true }));
        } else {
            $("#celestial-map-timeloc").hide();
            setData("config", JSON.stringify({ "timeloc": false }));
        }
    });

    $("#target_enable").on("change", function () {
        if ($('#target_enable').is(':checked')) {
            $("#celestial-map-target").show();
            $("#target_autohide").attr('disabled', false);
            setData("config", JSON.stringify({ "target_coords": true }));
        } else {
            $("#celestial-map-target").hide();
            $("#target_autohide").attr('disabled', true);
            setData("config", JSON.stringify({ "target_coords": false }));
        }
    });

    $("#target_autohide").on("change", function () {
        if ($('#target_autohide').is(':checked')) {
            $("#celestial-map-target").show();
            setData("config", JSON.stringify({ "target_autohide": true }));
        } else {
            setData("config", JSON.stringify({ "target_autohide": false }));
        }
    });

    $("#system_timeloc").on("change", function () {
        if ($("#system_timeloc").is(':checked')) {
            systemLocationTime(true);
            setData("config", JSON.stringify({ "use_system_loctime": true }));
        } else {
            systemLocationTime(false);
            setData("config", JSON.stringify({ "use_system_loctime": false }));
        }
    });

    $("#leds_enable").on("change", function () {
        if ($("#leds_enable").is(':checked')) {
            ledsControl(true);
            setData("config", JSON.stringify({ "enable_leds": true }));
        } else {
            ledsControl(false);
            setData("config", JSON.stringify({ "enable_leds": false }));
        }
    });

}

function toggleStatus() {
    $("#_system-status").addClass("button-active");
    $("#_system-events").removeClass("button-active");
    $("#_system-settings").removeClass("button-active");

    $("#system-status").show();
    $("#system-events").hide();
    $("#system-settings").hide();
}

function toggleEvents() {
    $("#_system-status").removeClass("button-active");
    $("#_system-events").addClass("button-active");
    $("#_system-settings").removeClass("button-active");

    $("#system-status").hide();
    $("#system-events").show();
    $("#system-settings").hide();
}

function toggleSettings() {
    $("#_system-status").removeClass("button-active");
    $("#_system-events").removeClass("button-active");
    $("#_system-settings").addClass("button-active");

    $("#system-status").hide();
    $("#system-events").hide();
    $("#system-settings").show();
}

function systemUpdate() {

    if (!confirm("Press OK to confirm system update")) {
        return;
    }

    syslogPrint("System update initiated", "warning", true);

    var data = { 'action': "update" };
    socket.timeout(5000).emit("system", data, (err) => {
        if (err) {
            console.log("System update timed out");
        } else {
            //console.log("System update requested");
        }
    });
}

function systemBackup() {
    if (!confirm("Press OK to confirm system backup")) {
        return;
    }

    syslogPrint("System backup initiated", "warning", true);

    var data = { 'action': "backup" };
    socket.timeout(5000).emit("system", data, (err) => {
        if (err) {
            console.log("System backup timed out");
        } else {
            //console.log("System backup requested");
        }
    });
}

function systemRestore() {
    if (!confirm("Press OK to confirm system restore")) {
        return;
    }

    syslogPrint("System restore initiated", "warning", true);

    var data = { 'action': "restore" };
    socket.timeout(5000).emit("system", data, (err) => {
        if (err) {
            console.log("System restore timed out");
        } else {
            //console.log("System restore requested");
        }
    });
}

function systemRestart() {
    if (!confirm("Press OK to confirm system restart")) {
        return;
    }

    syslogPrint("System restart initiated", "warning", true);

    var data = { 'action': "restart" };
    socket.timeout(5000).emit("system", data, (err) => {
        if (err) {
            console.log("System restart timed out");
        } else {
            //console.log("System restart requested");
        }
    });
}

function systemShutdown() {
    if (!confirm("Press OK to confirm system shutdown")) {
        return;
    }

    syslogPrint("System shutdown initiated", "warning", true);

    var data = { 'action': "shutdown" };
    socket.timeout(5000).emit("system", data, (err) => {
        if (err) {
            console.log("System shutdown timed out");
        } else {
            //console.log("System shudown requested");
        }
    });
}

function systemUpdateInfo() {
    var data = { 'action': "info" };
    socket.timeout(5000).emit("system", data, (err) => {
        if (err) {
            console.log("System info request timed out");
        } else {
            //console.log("System info update requested");
        }
    });
}

function ledsControl(status) {
    if (status === true) {
        var action = "ledson"
    } else if (status === false)  {
        var action = "ledsoff"
    } else {
        return
    }

    var data = { 'action': action };
    socket.timeout(5000).emit("system", data, (err) => {
        if (err) {
            console.log("LEDs control timed out");
        } else {
            //console.log("LEDs control requested");
        }
    });
}

export {
    updateSystem,
    systemEvents
}
