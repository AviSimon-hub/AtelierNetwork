#pragma once
#include <string>
using namespace std;

class User {
private:
	string id;
	string name;
	string email;
	string description;
	string tags[5];
public:

	User();

	void initUser(string newId, string newName, string newEmail, string newDescription, string newTags[5]);

	~User();

	void updateProfile(string newName, string newDescription, string newTags[5]);

	void getProfile(string storedId, string storedName, string storedEmail, string storedDescription, string storedTags[5]);

};