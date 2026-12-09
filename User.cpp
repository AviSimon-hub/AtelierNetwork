#include "User.h"

User::User() {

}

void User::initUser(string newType, string newId, string newName, string newEmail, string newDescription, string newTags[5]) {
	type = newType;
	id = newId;
	name = newName;
	email = newEmail;
	description = newDescription;
	for (int i = 0; i < 5; i++) {
		tags[i] = newTags[i];
	}
}

User::~User() {

}

void User::updateProfile(string newName, string newDescription, string newTags[5]) {
	name = newName;
	description = newDescription;
	for (int i = 0; i < 5; i++) {
		tags[i] = newTags[i];
	}
}

void User::getProfile(string storedId, string storedName, string storedEmail, string storedDescription, string storedTags[5]) {

}

string User::getId() {
	return id;
}

string User::getEmail() {
	return email;
}

string User::getType() {
	return type;
}

string User::getName() {
	return name;
}