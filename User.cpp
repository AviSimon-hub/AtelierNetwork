//User.cpp
#include "User.h"

User::User() {

}

void User::initUser(string newType, string newId, string newName, string newEmail, string newDescription, string newTags[5], string newJobs[3], string newLocation) {
	type = newType;
	id = newId;
	name = newName;
	email = newEmail;
	description = newDescription;
	for (int i = 0; i < 3; i++) {
		currentJobs[i] = 0;
	}

	for (int i = 0; i < 5; i++) {
		tags[i] = newTags[i];
	}

	for (int i = 0; i < 3; i++) {
		jobs[i] = newJobs[i];
		if (jobs[i] == "") {
			currentJobs[i] = 0;
		}
		else {
			currentJobs[i] = 1;
		}
	}

	location = newLocation;
}

User::~User() {

}

void User::updateProfile(string newName, string newDescription, string newTags[5], string newLocation) {
	name = newName;
	description = newDescription;
	for (int i = 0; i < 5; i++) {
		tags[i] = newTags[i];
	}
	location = newLocation;
}

void User::getProfile(string storedId, string storedName, string storedEmail, string storedDescription, string storedTags[5], string storedJobs[3], string storedLocation) {

}

void User::addJob(string newJob, int jobSlot) {
	jobs[jobSlot] = newJob;
	currentJobs[jobSlot] = true;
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

string User::getDescription() {
	return description;
}

string User::getTag(int tagSelect) {
	return tags[tagSelect];
}

string User::getJob(int jobNum) {
	return jobs[jobNum];
}

string User::getLocation() {
	return location;
}

bool User::checkJobActive(int jobNum) {
	return currentJobs[jobNum];
}