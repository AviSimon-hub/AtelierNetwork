// 370Server.cpp : This file contains the 'main' function. Program execution begins and ends there.
//

#include "httplib.h"
#include "json.hpp"
#include <iostream>
#include <fstream>
#include <string>
#include <vector>
#include "User.h"

// Shorthand so we can write "json" instead of "nlohmann::json".
using json = nlohmann::json;

static bool isLoggedIn = false;
User currentUser;

std::vector<std::string> readFileLines(const std::string path) {
    std::vector<std::string> lines;
    std::ifstream in(path);
    std::string line;
    while (std::getline(in, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();   // CRLF files
        lines.push_back(line);
    }
    return lines;       // empty if the file couldn't be opened
}

int main()
{

    httplib::Server svr;

    svr.set_default_headers({
        {"Access-Control-Allow-Origin", "*"},
        {"Access-Control-Allow-Methods", "GET, POST, OPTIONS"},
        {"Access-Control-Allow-Headers", "Content-Type"}
    });

    // Preflight requests
    svr.Options(R"(.*)", [](const httplib::Request&, httplib::Response& res) {
        res.status = 204;
        });

    // GET endpoint
    svr.Get("/api/hello", [](const httplib::Request&, httplib::Response& res) {
        json out = { {"message", "Hello from C++"} };
        res.set_content(out.dump(), "application/json");
        });

    svr.Get("/api/getprofilepublic/:type/:id", [](const httplib::Request& req, httplib::Response& res) {
        try {
            std::string fileloc;
            std::string type = req.path_params.at("type");
            if (type == "creators") {
                fileloc = "accounts/creators/";
            }
            else {
                fileloc = "accounts/orgs/";
            }
            std::string id = req.path_params.at("id");
            fileloc = fileloc.append(id);
            fileloc = fileloc.append("/");
            fileloc = fileloc.append(id);
            fileloc = fileloc.append(".txt");
            
            auto filelines = readFileLines(fileloc);

            json out = {
                {"id", filelines.at(0)},
                {"name", filelines.at(1)},
                {"email", filelines.at(2)},
                {"description", filelines.at(4)},
                {"tag1", filelines.at(6)},
                {"tag2", filelines.at(7)},
                {"tag3", filelines.at(8)},
                {"tag4", filelines.at(9)},
                {"tag5", filelines.at(10)},
            };
            res.set_content(out.dump(), "application/json");
        }
        catch (const std::exception& e) {
            // Any parsing or validation failure becomes a 400 response with an
            // error message instead of crashing the handler.
            res.status = 400;
            res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
        }
        });

    svr.Get("/api/getjobpublic/:id", [](const httplib::Request& req, httplib::Response& res) {
        try {
            std::string fileloc = "jobs/";
            std::string id = req.path_params.at("id");
            fileloc = fileloc.append(id);
            fileloc = fileloc.append(".txt");

            auto filelines = readFileLines(fileloc);

            json out = {
                {"id", filelines.at(0)},
                {"type", filelines.at(1)},
                {"header", filelines.at(2)},
                {"accountname", filelines.at(3)},
                {"accountid", filelines.at(4)},
                {"compensation", filelines.at(5)},
                {"location", filelines.at(6)},
                {"description", filelines.at(7)},
                {"tag1", filelines.at(9)},
                {"tag2", filelines.at(10)},
                {"tag3", filelines.at(11)},
            };
            res.set_content(out.dump(), "application/json");
        }
        catch (const std::exception& e) {
            // Any parsing or validation failure becomes a 400 response with an
            // error message instead of crashing the handler.
            res.status = 400;
            res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
        }
        });

    // POST endpoint with JSON body
    svr.Post("/api/add", [](const httplib::Request& req, httplib::Response& res) {
        try {
            // Parse the raw request body string into a JSON object.
                 // Throws json::parse_error if the body is not valid JSON.
            json in = json::parse(req.body);

            // .at("key") throws if the key is missing.
            // .get<int>() throws if the value is not a number.
            int a = in.at("a").get<int>();
            int b = in.at("b").get<int>();

            // ---- Replace this line with a call into YOUR logic ----
            int sum = a + b;

            // Send the result back as JSON.
            res.set_content(json{ {"sum", sum} }.dump(), "application/json");
        }
        catch (const std::exception& e) {
            // Any parsing or validation failure becomes a 400 response with an
            // error message instead of crashing the handler.
            res.status = 400;
            res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
        }
        });

    // Optionally serve your frontend files from the same server (avoids CORS entirely)
    svr.set_mount_point("/", "./public");


    std::cout << "Listening on http://localhost:8080...\n";
    if (!svr.listen("localhost", 8080)) {
        std::cerr << "Failed to bind to port 8080 (is something else using it?)\n";
        return EXIT_FAILURE;
    }

    return EXIT_SUCCESS;
}
