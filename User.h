//User.h
#pragma once
#include <string>
using namespace std;

class User {
private:
	//paramaters for user
	string type;
	string id;
	string name;
	string email;
	string description;
	string tags[5];
	string jobs[3];
	bool currentJobs[3];
	string location;
	string media[6];
	bool currentMedia[6];
public:

	User();

	void initUser(string type, string newId, string newName, string newEmail, string newDescription, string newTags[5], string newJobs[3], string newLocation, string newMedia[6]);

	~User();

	void updateProfile(string newName, string newDescription, string newTags[5], string newLocation);

	void getProfile(string storedId, string storedName, string storedEmail, string storedDescription, string storedTags[5], string storedJobs[3], string storedLocation, string storedMedia[6]);

	void addJob(string newJob, int jobSlot);

	string getType();
	
	string getId();

	string getEmail();

	string getDescription();

	string getName();

	string getTag(int tagSelect);
	
	string getJob(int jobNum);

	string getLocation();

	bool checkJobActive(int jobNum);

	string getMedia(int mediaNum);

	bool checkMediaActive(int mediaNum);

	void addMedia(string newMedia, int mediaSlot);


};