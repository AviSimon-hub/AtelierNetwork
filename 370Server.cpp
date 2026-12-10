
//370Server.cpp
#include "httplib.h"
#include "json.hpp"
#include <iostream>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>
#include <cctype>
#include <ctime>
#include <sodium.h>
#include "User.h"

//shorthand so we can write "json" instead of "nlohmann::json".
using json = nlohmann::json;
namespace fs = std::filesystem;

static bool isLoggedIn = false;
static User currentUser; //to be replaced with multiple users later

std::vector<std::string> readFileLines(const std::string& path) {
    std::vector<std::string> lines;
    std::ifstream in(path);
    std::string line;
    while (std::getline(in, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();   // CRLF files
        lines.push_back(line);
    }
    return lines;       // empty if the file couldn't be opened
}

static std::string hashPassword(const std::string& password) {
    char out[crypto_pwhash_STRBYTES];
    if (crypto_pwhash_str(out, password.c_str(), password.size(),
        crypto_pwhash_OPSLIMIT_INTERACTIVE,
        crypto_pwhash_MEMLIMIT_INTERACTIVE) != 0)
        throw std::runtime_error("hashing failed");
    return out;
}

static bool verifyPassword(const std::string& hash, const std::string& password) {
    return crypto_pwhash_str_verify(hash.c_str(), password.c_str(), password.size()) == 0;
}

static std::string accountDir(const std::string& type) {
    if (type == "creators") return "accounts/creators/";
    if (type == "orgs")     return "accounts/orgs/";
    return "";
}

// Returns the lowercase extension if the file is an allowed media type, otherwise "".
static std::string mediaExt(const std::string& name) {
    auto dot = name.rfind('.');
    if (dot == std::string::npos) return "";
    std::string ext = name.substr(dot);
    for (auto& ch : ext) ch = static_cast<char>(std::tolower(static_cast<unsigned char>(ch)));
    bool ok = (ext == ".jpg" || ext == ".jpeg" || ext == ".png" || ext == ".mp3" || ext == ".mp4");
    return ok ? ext : "";
}

static const size_t MAX_MEDIA_BYTES = 20 * 1024 * 1024;   // per file

int main()
{
    if (sodium_init() < 0) return 1;
    httplib::Server svr;
    svr.set_payload_max_length(6 * MAX_MEDIA_BYTES + 1024 * 1024);   // 6 media slots per request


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
        json out = { {"message", "Server Communication Confirmed"} };
        res.set_content(out.dump(), "application/json");
        });

    svr.Get("/api/getprofilepublic/:type/:id", [](const httplib::Request& req, httplib::Response& res) {
        try {
            std::string fileloc;
            std::string type = req.path_params.at("type");
            fileloc = accountDir(type);
            std::string id = req.path_params.at("id");
            fileloc = fileloc.append(id);
            fileloc = fileloc.append("/");
            fileloc = fileloc.append(id);
            fileloc = fileloc.append(".txt");
            
            auto filelines = readFileLines(fileloc);

            json media = json::array();
            for (int i = 0; i < 6; i++) {
                const std::string& f = filelines.at(19 + i);
                if (!mediaExt(f).empty() && fs::exists(fs::path(fileloc).parent_path() / f))
                    media.push_back({ {"slot", i}, {"file", f}, {"url", "/api/getmedia/" + type + "/" + id + "/" + f} });
            }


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
                {"job1", filelines.at(13)},
                {"job2", filelines.at(14)},
                {"job3", filelines.at(15)},
                {"location", filelines.at(17)},
                {"media", media},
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

    svr.Get("/api/getids/:type", [](const httplib::Request& req, httplib::Response& res) {
        std::string type = req.path_params.at("type");
        std::string dir = (type == "jobs") ? "jobs/" : accountDir(type);
        if (dir.empty()) {
            res.status = 404;
            res.set_content(json{ {"error", "unknown type"} }.dump(), "application/json");
            return;
        }

        std::vector<std::string> ids;
        std::error_code ec;   // a missing folder just gives an empty list
        for (const auto& entry : fs::directory_iterator(dir, ec)) {
            ids.push_back(entry.path().stem().string());   // stem() drops the extension
        }

        res.set_content(json{ {"ids", ids} }.dump(), "application/json");
        });

    svr.Get("/api/getmedia/:type/:id/:file", [](const httplib::Request& req, httplib::Response& res) {
        std::string dir = accountDir(req.path_params.at("type"));
        std::string id = req.path_params.at("id");
        std::string file = req.path_params.at("file");
        if (dir.empty() || mediaExt(file).empty()) { res.status = 404; return; }

        auto lines = readFileLines(dir + id + "/" + id + ".txt");
        bool listed = false;
        for (size_t i = 19; i < 25 && i < lines.size(); i++) {
            if (lines[i] == file) listed = true;
        }
        if (!listed) { res.status = 404; return; }

        res.set_header("X-Content-Type-Options", "nosniff");
        res.set_file_content(dir + id + "/" + file);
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

    svr.Post("/api/createaccount", [](const httplib::Request& req, httplib::Response& res) {
        if (!isLoggedIn) {
            try {
                json in = json::parse(req.body);
                std::string type = in.at("type").get<std::string>();
                std::string name = in.at("name").get<std::string>();
                std::string email = in.at("email").get<std::string>();
                std::string pw = in.at("password").get<std::string>();

                std::string id;
                for (unsigned char c : name) {
                    if (std::isalnum(c) && c < 128) {          // ASCII letters and digits only
                        id += static_cast<char>(std::tolower(c));
                    }
                }

                std::string dir = accountDir(type);

                fs::path folder = fs::path(dir) / id;
                fs::path passFile = folder / (id + ".pass");
                fs::path profileFile = folder / (id + ".txt");

                fs::create_directories(folder);
                std::ofstream(passFile) << hashPassword(pw) << "\n";

                std::string defDesc = "add description...";
                std::string defTags[5] = { "default_tag0",  "default_tag1" , "default_tag2", "default_tag3", "default_tag4" };
                std::string tempJobs[3] = { "", "", "" };
                std::string tempMedia[6] = { "", "", "", "", "", ""};
                std::string defLocation = "no location";
                currentUser.initUser(type, id, name, email, defDesc, defTags, tempJobs, defLocation, tempMedia);

                std::ofstream out(profileFile);
                out << id << "\n"
                    << name << "\n"
                    << email << "\n"
                    << "\n"
                    << defDesc << "\n"
                    << "tags/\n"
                    << defTags[0] << "\n"
                    << defTags[1] << "\n"
                    << defTags[2] << "\n"
                    << defTags[3] << "\n"
                    << defTags[4] << "\n"
                    << "/endtags\n"
                    << "jobs/\n"
                    << "\n"
                    << "\n"
                    << "\n"
                    << "/endjobs\n"
                    << defLocation << "\n"
                    << "media/\n"
                    << "\n"
                    << "\n"
                    << "\n"
                    << "\n"
                    << "\n"
                    << "\n"
                    << "/endmedia\n";

                isLoggedIn = true;

                res.status = 201;
                res.set_content(json{ {"ok", true} }.dump(), "application/json");
            }
            catch (const json::exception& e) {
                res.status = 400;
                res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
            }
            catch (const std::exception& e) {
                res.status = 500;
                res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
            }
        }
        else {
            res.status = 400;
            res.set_content(json{ {"error", "Logged In Already"}}.dump(), "application/json");
        }
        });

    svr.Post("/api/login", [](const httplib::Request& req, httplib::Response& res) {
        if (!isLoggedIn) {
            try {
                json in = json::parse(req.body);
                std::string type = in.at("type").get<std::string>();
                std::string id = in.at("id").get<std::string>();
                std::string pw = in.at("password").get<std::string>();

                std::string dir = accountDir(type);
                if (dir.empty()) {
                    res.status = 401;
                    res.set_content(json{ {"error", "invalid id or password"} }.dump(), "application/json");
                    return;
                }

                fs::path folder = fs::path(dir) / id;

                // 1. Verify the password against the stored hash
                std::ifstream f(folder / (id + ".pass"));
                std::string hash;
                if (!std::getline(f, hash) || !verifyPassword(hash, pw)) {
                    res.status = 401;
                    res.set_content(json{ {"error", "invalid id or password"} }.dump(), "application/json");
                    return;
                }

                // 2. Read the profile file
                auto lines = readFileLines((folder / (id + ".txt")).string());

                // Layout (0-based): 0 id, 1 name, 2 email, 3 blank, 4 description,
                // 5 "tags/", 6-10 tags, 11 "/endtags"
                if (lines.size() < 26) {
                    res.status = 500;
                    res.set_content(json{ {"error", "profile file missing or malformed"} }.dump(), "application/json");
                    return;
                }

                std::string tags[5];
                for (int i = 0; i < 5; ++i) {
                    tags[i] = lines[6 + i];
                }

                std::string jobs[3];
                for (int i = 0; i < 3; ++i)
                    jobs[i] = lines[13 + i];

                std::string media[6];
                for (int i = 0; i < 6; ++i)
                    media[i] = lines[19 + i];

                // 3. Load it into the global user
                currentUser.initUser(type, lines[0], lines[1], lines[2], lines[4], tags, jobs, lines[17], media);

                // 4. Set login flag
                isLoggedIn = true;

                res.set_content(json{ {"ok", true}, {"id", lines[0]} }.dump(), "application/json");
            }
            catch (const json::exception& e) {
                res.status = 400;
                res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
            }
            catch (const std::exception& e) {
                res.status = 500;
                res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
            }
        }
        else {
            res.status = 400;
            res.set_content(json{ {"error", "Already Logged In"} }.dump(), "application/json");
        }
        });

    
    svr.Post("/api/logout", [](const httplib::Request& req, httplib::Response& res) {
        try {
            

            isLoggedIn = false;

            //could clear user class here but will be overwritten on next login

            res.status = 200;
            res.set_content(json{ {"ok", true} }.dump(), "application/json");
        }
        catch (const std::exception& e) {
            //400 error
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

    svr.Post("/api/updateprofile", [](const httplib::Request& req, httplib::Response& res) {
        if (isLoggedIn) {
            try {
                if (!req.is_multipart_form_data()) {
                    res.status = 400;
                    res.set_content(json{ {"error", "expected multipart/form-data"} }.dump(), "application/json");
                    return;
                }
                auto field = [&req](const std::string& k) { return req.form.get_field(k); };

                std::string name = field("name");
                std::string description = field("description");
                std::string location = field("location");
                std::string tags[5];
                for (int i = 0; i < 5; i++) tags[i] = field("tag" + std::to_string(i));

                // check everything first so a bad request changes nothing
                auto files = req.form.get_files("media");
                size_t freeSlots = 0;
                for (int i = 0; i < 6; i++) {
                    if (!currentUser.checkMediaActive(i) || field("deleteMedia" + std::to_string(i)) == "1") freeSlots++;
                }
                if (files.size() > freeSlots) {
                    res.status = 400;
                    res.set_content(json{ {"error", "No Available Media Slots"} }.dump(), "application/json");
                    return;
                }
                for (const auto& f : files) {
                    if (mediaExt(f.filename).empty() || f.content.empty() || f.content.size() > MAX_MEDIA_BYTES) {
                        res.status = 400;
                        res.set_content(json{ {"error", "only .jpg, .jpeg, .png, .mp3, .mp4 files up to 20 MB"} }.dump(), "application/json");
                        return;
                    }
                }

                std::string id = currentUser.getId();
                fs::path folder = fs::path(accountDir(currentUser.getType())) / id;

                for (int i = 0; i < 6; i++) {   // 1. free flagged slots
                    if (currentUser.checkMediaActive(i) && field("deleteMedia" + std::to_string(i)) == "1") {
                        fs::remove(folder / currentUser.getMedia(i));
                        currentUser.addMedia("", i);
                    }
                }
                for (const auto& f : files) {   // 2. uploads take the first empty slots
                    int slot = 0;
                    while (currentUser.checkMediaActive(slot)) slot++;
                    std::string stored = "m" + std::to_string(slot) + "_" + std::to_string(std::time(nullptr)) + mediaExt(f.filename);
                    std::ofstream(folder / stored, std::ios::binary).write(f.content.data(), f.content.size());
                    currentUser.addMedia(stored, slot);
                }

                currentUser.updateProfile(name, description, tags, location);

                std::ofstream out(folder / (id + ".txt"));
                out << id << "\n"
                    << name << "\n"
                    << currentUser.getEmail() << "\n"
                    << "\n"
                    << description << "\n"
                    << "tags/\n"
                    << tags[0] << "\n"
                    << tags[1] << "\n"
                    << tags[2] << "\n"
                    << tags[3] << "\n"
                    << tags[4] << "\n"
                    << "/endtags\n"
                    << "jobs/\n"
                    << currentUser.getJob(0) << "\n"
                    << currentUser.getJob(1) << "\n"
                    << currentUser.getJob(2) << "\n"
                    << "/endjobs\n"
                    << location << "\n"
                    << "media/\n";
                for (int i = 0; i < 6; i++) out << currentUser.getMedia(i) << "\n";
                out << "/endmedia\n";

                res.status = 201;
                res.set_content(json{ {"ok", true} }.dump(), "application/json");
            }
            catch (const std::exception& e) {
                res.status = 500;
                res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
            }
        }
        else {
            res.status = 400;
            res.set_content(json{ {"error", "Not Logged In"} }.dump(), "application/json");
        }

        });

    svr.Post("/api/createjob", [](const httplib::Request& req, httplib::Response& res) {
        if (isLoggedIn) {
            try {
                json in = json::parse(req.body);
                std::string type = in.at("type").get<std::string>();
                std::string userId = currentUser.getId();
                std::string userName = currentUser.getName();
                std::string header = in.at("header").get<std::string>();
                std::string compensation = in.at("compensation").get<std::string>();
                std::string location = in.at("location").get<std::string>();
                std::string description = in.at("description").get<std::string>();

                std::string tags[3];

                tags[0] = in.at("tag0").get<std::string>();
                tags[1] = in.at("tag1").get<std::string>();
                tags[2] = in.at("tag2").get<std::string>();

                std::string jobId;
                for (unsigned char c : header) {
                    if (std::isalnum(c) && c < 128) {          // ASCII letters and digits only
                        jobId += static_cast<char>(std::tolower(c));
                    }
                }

                for (int i = 0; i < 3; i++) {
                    if (!currentUser.checkJobActive(i)) {
                        currentUser.addJob(jobId, i);

                        //this lowkey sucks but idgaf
                        std::string ufileloc = accountDir(currentUser.getType());
                        ufileloc = ufileloc.append(userId);
                        ufileloc = ufileloc.append("/");
                        ufileloc = ufileloc.append(userId);
                        ufileloc = ufileloc.append(".txt");
                        std::ofstream out(ufileloc);
                        out << userId << "\n"
                            << currentUser.getName() << "\n"
                            << currentUser.getEmail() << "\n"
                            << "\n"
                            << currentUser.getDescription() << "\n"
                            << "tags/\n"
                            << currentUser.getTag(0) << "\n"
                            << currentUser.getTag(1) << "\n"
                            << currentUser.getTag(2) << "\n"
                            << currentUser.getTag(3) << "\n"
                            << currentUser.getTag(4) << "\n"
                            << "/endtags\n"
                            << "jobs/\n"
                            << currentUser.getJob(0) << "\n"
                            << currentUser.getJob(1) << "\n"
                            << currentUser.getJob(2) << "\n"
                            << "/endjobs\n"
                            << currentUser.getLocation() << "\n"
                            << "media/\n";
                        for (int m = 0; m < 6; m++) out << currentUser.getMedia(m) << "\n";
                        out << "/endmedia\n";
                        //end of ts

                        break;
                    }
                    else if (i == 2) {
                        res.status = 400;
                        res.set_content(json{ {"error", "No Available Job Slots"} }.dump(), "application/json");
                        return;
                    }
                }

                std::string fileloc = "jobs/";
                fileloc = fileloc.append(jobId);
                fileloc = fileloc.append(".txt");

                std::ofstream out(fileloc);
                out << jobId << "\n"
                    << type << "\n"
                    << header << "\n"
                    << userName << "\n"
                    << userId << "\n"
                    << compensation << "\n"
                    << location << "\n"
                    << description << "\n"
                    << "tags/\n"
                    << tags[0] << "\n"
                    << tags[1] << "\n"
                    << tags[2] << "\n"
                    << "/endtags\n";

                res.status = 201;
                res.set_content(json{ {"ok", true} }.dump(), "application/json");
            }
            catch (const json::exception& e) {
                res.status = 400;
                res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
            }
            catch (const std::exception& e) {
                res.status = 500;
                res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
            }
        }
        else {
            res.status = 400;
            res.set_content(json{ {"error", "Not Logged In"} }.dump(), "application/json");
        }
        });

    svr.Post("/api/deletejob", [](const httplib::Request& req, httplib::Response& res) {
        if (isLoggedIn) {
            try {
                json in = json::parse(req.body);
                std::string jobId = in.at("jobId").get<std::string>();
                std::string userId = currentUser.getId();
                std::string userName = currentUser.getName();

                std::string fileloc = "jobs/";
                fileloc = fileloc.append(jobId);
                fileloc = fileloc.append(".txt");


                if (!fs::exists(fileloc)) {
                    res.status = 500;
                    res.set_content(json{ {"error", "profile file missing"} }.dump(), "application/json");
                    return;
                }

                {
                    std::ifstream openedfile(fileloc);
                    std::string line;
                    for (int i = 1; i <= 5; ++i) {
                        if (!std::getline(openedfile, line)) {
                            res.status = 500;
                            res.set_content(json{ {"error", "file is too small"} }.dump(), "application/json");
                            return;
                        }
                    }

                    if (line != userId) {
                        res.status = 401;
                        res.set_content(json{ {"error", "account does not own job"} }.dump(), "application/json");
                        return;
                    }

                }

                for (int i = 0; i < 3; i++) {
                    if (currentUser.getJob(i) == jobId) {
                        currentUser.addJob("", i);

                        //this lowkey sucks but idgaf
                        std::string ufileloc = accountDir(currentUser.getType());
                        ufileloc = ufileloc.append(userId);
                        ufileloc = ufileloc.append("/");
                        ufileloc = ufileloc.append(userId);
                        ufileloc = ufileloc.append(".txt");
                        std::ofstream out(ufileloc);
                        out << userId << "\n"
                            << currentUser.getName() << "\n"
                            << currentUser.getEmail() << "\n"
                            << "\n"
                            << currentUser.getDescription() << "\n"
                            << "tags/\n"
                            << currentUser.getTag(0) << "\n"
                            << currentUser.getTag(1) << "\n"
                            << currentUser.getTag(2) << "\n"
                            << currentUser.getTag(3) << "\n"
                            << currentUser.getTag(4) << "\n"
                            << "/endtags\n"
                            << "jobs/\n"
                            << currentUser.getJob(0) << "\n"
                            << currentUser.getJob(1) << "\n"
                            << currentUser.getJob(2) << "\n"
                            << "/endjobs\n"
                            << currentUser.getLocation() << "\n"
                            << "media/\n";
                        for (int m = 0; m < 6; m++) out << currentUser.getMedia(m) << "\n";
                        out << "/endmedia\n";
                        //end of ts

                        break;
                    }
                    else if (i == 2) {
                        res.status = 400;
                        res.set_content(json{ {"error", "Job Not Stored in User class"} }.dump(), "application/json");
                        return;
                    }
                }

                fs::remove(fileloc);

                res.status = 201;
                res.set_content(json{ {"ok", true} }.dump(), "application/json");
            }
            catch (const json::exception& e) {
                res.status = 400;
                res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
            }
            catch (const std::exception& e) {
                res.status = 500;
                res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
            }
        }
        else {
            res.status = 400;
            res.set_content(json{ {"error", "Not Logged In"} }.dump(), "application/json");
        }
        });

    svr.set_mount_point("/", "./public");


    std::cout << "Listening on http://localhost:8080...\n";
    if (!svr.listen("localhost", 8080)) {
        std::cerr << "Failed to bind to port 8080 (is something else using it?)\n";
        return EXIT_FAILURE;
    }

    return EXIT_SUCCESS;
}
