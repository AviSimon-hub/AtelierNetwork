//User.h
#pragma once
#include <string>
using namespace std;

class User {
private:
	string type;
	string id;
	string name;
	string email;
	string description;
	string tags[5];
	string jobs[3];
	string location;
	bool currentJobs[3];
public:

	User();

	void initUser(string type, string newId, string newName, string newEmail, string newDescription, string newTags[5], string newJobs[3], string newLocation);

	~User();

	void updateProfile(string newName, string newDescription, string newTags[5], string newLocation);

	void getProfile(string storedId, string storedName, string storedEmail, string storedDescription, string storedTags[5], string storedJobs[3], string storedLocation);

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

};