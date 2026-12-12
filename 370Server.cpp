
//370Server.cpp
//includes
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

//shorthand for ease of writing
using json = nlohmann::json;
namespace fs = std::filesystem;

static bool isLoggedIn = false;
static User currentUser; //to be replaced with multiple users later

//this function opens a file, stores each line, and then returns the lines in a vector for use elsewhere
std::vector<std::string> readFileLines(const std::string& path) {
    std::vector<std::string> lines;
    std::ifstream in(path);
    std::string line;
    while (std::getline(in, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        lines.push_back(line);
    }
    return lines;       //empty if the file couldn't be opened
}

//hashes a password string using libsodium salted hash
static std::string hashPassword(const std::string& password) {
    char out[crypto_pwhash_STRBYTES];
    if (crypto_pwhash_str(out, password.c_str(), password.size(),
        crypto_pwhash_OPSLIMIT_INTERACTIVE,
        crypto_pwhash_MEMLIMIT_INTERACTIVE) != 0)
        throw std::runtime_error("hashing failed");
    return out;
}

//unhashes the stored password and checks it matches the stored password using libsodium
static bool verifyPassword(const std::string& hash, const std::string& password) {
    return crypto_pwhash_str_verify(hash.c_str(), password.c_str(), password.size()) == 0;
}

//helper function to find an account's directory
static std::string accountDir(const std::string& type) {
    if (type == "creators") return "accounts/creators/";
    if (type == "orgs")     return "accounts/orgs/";
    return "";
}

//returns the lowercase extension if the file is an allowed media type, otherwise "".
static std::string mediaExt(const std::string& name) {
    auto dot = name.rfind('.');
    if (dot == std::string::npos) return "";
    std::string ext = name.substr(dot);
    for (auto& ch : ext) ch = static_cast<char>(std::tolower(static_cast<unsigned char>(ch)));
    bool ok = (ext == ".jpg" || ext == ".jpeg" || ext == ".png" || ext == ".mp3" || ext == ".mp4");
    return ok ? ext : "";
}

static const size_t MAX_MEDIA_BYTES = 20 * 1024 * 1024;   //10MB upload limit

int main()
{
    //inits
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

    //testing function to confirm communication between client & server
    svr.Get("/api/hello", [](const httplib::Request&, httplib::Response& res) {
        json out = { {"message", "Server Communication Confirmed"} };
        res.set_content(out.dump(), "application/json");
        });

    //the client specifies a user ID and a user type and the server returns all of its public information
    svr.Get("/api/getprofilepublic/:type/:id", [](const httplib::Request& req, httplib::Response& res) {
        try {
            //defining the filepath
            std::string fileloc;
            std::string type = req.path_params.at("type");
            fileloc = accountDir(type);
            std::string id = req.path_params.at("id");
            fileloc = fileloc.append(id);
            fileloc = fileloc.append("/");
            fileloc = fileloc.append(id);
            fileloc = fileloc.append(".txt");
            
            auto filelines = readFileLines(fileloc);

            //storing the media filenames in an array to be sent
            json media = json::array();
            for (int i = 0; i < 6; i++) {
                const std::string& f = filelines.at(19 + i);
                if (!mediaExt(f).empty() && fs::exists(fs::path(fileloc).parent_path() / f))
                    media.push_back({ {"slot", i}, {"file", f}, {"url", "/api/getmedia/" + type + "/" + id + "/" + f} });
            }

            //return file info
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
            res.status = 400;
            res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
        }
        });

    //The client specifies a type and the server returns the ids of all accounts/jobs of that type
    svr.Get("/api/getids/:type", [](const httplib::Request& req, httplib::Response& res) {
        std::string type = req.path_params.at("type");
        std::string dir = (type == "jobs") ? "jobs/" : accountDir(type);
        if (dir.empty()) {
            res.status = 404;
            res.set_content(json{ {"error", "unknown type"} }.dump(), "application/json");
            return;
        }

        std::vector<std::string> ids;
        std::error_code ec;
        //iterates through directory while removing file extensions
        for (const auto& entry : fs::directory_iterator(dir, ec)) {
            ids.push_back(entry.path().stem().string());
        }

        res.set_content(json{ {"ids", ids} }.dump(), "application/json");
        });

    //takes a user type, user id, and the media's filename and returns the media file's path if it exists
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

    //takes a job's id and returns the associated public info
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
            res.status = 400;
            res.set_content(json{ {"error", e.what()} }.dump(), "application/json");
        }
        });

    //takes data to initialize a new user and returns an ok
    svr.Post("/api/createaccount", [](const httplib::Request& req, httplib::Response& res) {
        if (!isLoggedIn) {
            try {
                json in = json::parse(req.body);
                std::string type = in.at("type").get<std::string>();
                std::string name = in.at("name").get<std::string>();
                std::string email = in.at("email").get<std::string>();
                std::string pw = in.at("password").get<std::string>();

                //setting id to be name with no spaces only lowercase
                std::string id;
                for (unsigned char c : name) {
                    if (std::isalnum(c) && c < 128) {
                        id += static_cast<char>(std::tolower(c));
                    }
                }

                //creating new folder for user
                std::string dir = accountDir(type);

                fs::path folder = fs::path(dir) / id;
                fs::path passFile = folder / (id + ".pass");
                fs::path profileFile = folder / (id + ".txt");

                //create pass file
                fs::create_directories(folder);
                std::ofstream(passFile) << hashPassword(pw) << "\n";

                std::string defDesc = "add description...";
                std::string defTags[5] = { "default_tag0",  "default_tag1" , "default_tag2", "default_tag3", "default_tag4" };
                std::string tempJobs[3] = { "", "", "" };
                std::string tempMedia[6] = { "", "", "", "", "", ""};
                std::string defLocation = "no location";
                currentUser.initUser(type, id, name, email, defDesc, defTags, tempJobs, defLocation, tempMedia);

                //filling user file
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

                //setting user to active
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

    //takes user information and returns a login confirmation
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

                //verifying the password against the stored hash
                std::ifstream f(folder / (id + ".pass"));
                std::string hash;
                if (!std::getline(f, hash) || !verifyPassword(hash, pw)) {
                    res.status = 401;
                    res.set_content(json{ {"error", "invalid id or password"} }.dump(), "application/json");
                    return;
                }

                //reading the profile file
                auto lines = readFileLines((folder / (id + ".txt")).string());

                //check for correct size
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

                //initialing active user
                currentUser.initUser(type, lines[0], lines[1], lines[2], lines[4], tags, jobs, lines[17], media);

                //set login flag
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

    //sets logged in flag to false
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

    //updates user folder to reflect changes in client and uploads media files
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

                //checking if any media was deleted first
                auto files = req.form.get_files("media");
                size_t freeSlots = 0;
                for (int i = 0; i < 6; i++) {
                    if (!currentUser.checkMediaActive(i) || field("deleteMedia" + std::to_string(i)) == "1") freeSlots++;
                }
                //checking if there are enough free media slots
                if (files.size() > freeSlots) {
                    res.status = 400;
                    res.set_content(json{ {"error", "No Available Media Slots"} }.dump(), "application/json");
                    return;
                }
                //checking for correct types
                for (const auto& f : files) {
                    if (mediaExt(f.filename).empty() || f.content.empty() || f.content.size() > MAX_MEDIA_BYTES) {
                        res.status = 400;
                        res.set_content(json{ {"error", "only .jpg, .jpeg, .png, .mp3, .mp4 files up to 20 MB"} }.dump(), "application/json");
                        return;
                    }
                }

                std::string id = currentUser.getId();
                fs::path folder = fs::path(accountDir(currentUser.getType())) / id;

                //free slots marked for deletion and delete files
                for (int i = 0; i < 6; i++) {
                    if (currentUser.checkMediaActive(i) && field("deleteMedia" + std::to_string(i)) == "1") {
                        fs::remove(folder / currentUser.getMedia(i));
                        currentUser.addMedia("", i);
                    }
                }
                //upload media to first available slot
                for (const auto& f : files) {
                    int slot = 0;
                    while (currentUser.checkMediaActive(slot)) slot++;
                    std::string stored = "m" + std::to_string(slot) + "_" + std::to_string(std::time(nullptr)) + mediaExt(f.filename);
                    std::ofstream(folder / stored, std::ios::binary).write(f.content.data(), f.content.size());
                    currentUser.addMedia(stored, slot);
                }

                //update active profile object
                currentUser.updateProfile(name, description, tags, location);

                //fill file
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

    //takes new job information from the client and creates a file for it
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

                //writes to user file (convolutedly)
                for (int i = 0; i < 3; i++) {
                    if (!currentUser.checkJobActive(i)) {
                        currentUser.addJob(jobId, i);

                        //this lowkey sucks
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


                //write to new job file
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

    //removes job from database and removes it from user file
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

                //removes from user file with too much code
                for (int i = 0; i < 3; i++) {
                    if (currentUser.getJob(i) == jobId) {
                        currentUser.addJob("", i);

                        //this lowkey sucks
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

                //remove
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

    //terminal message
    std::cout << "Listening on http://localhost:8080...\n";
    if (!svr.listen("localhost", 8080)) {
        std::cerr << "Failed to bind to port 8080 (is something else using it?)\n";
        return EXIT_FAILURE;
    }

    return EXIT_SUCCESS;
}
