//User.cpp
#include "User.h"

User::User() {

}

//fills user information from main
void User::initUser(string newType, string newId, string newName, string newEmail, string newDescription, string newTags[5], string newJobs[3], string newLocation, string newMedia[6]) {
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

	for (int i = 0; i < 6; i++) {
		media[i] = newMedia[i];
		if (media[i] == "") {
			currentMedia[i] = 0;
		}
		else {
			currentMedia[i] = 1;
		}
	}

	location = newLocation;
}

User::~User() {

}

//changes name, description, tags, and location
void User::updateProfile(string newName, string newDescription, string newTags[5], string newLocation) {
	name = newName;
	description = newDescription;
	for (int i = 0; i < 5; i++) {
		tags[i] = newTags[i];
	}
	location = newLocation;
}

//unused
void User::getProfile(string storedId, string storedName, string storedEmail, string storedDescription, string storedTags[5], string storedJobs[3], string storedLocation, string storedMedia[6]) {

}

//adds a job to an empty slot
void User::addJob(string newJob, int jobSlot) {
	jobs[jobSlot] = newJob;
	currentJobs[jobSlot] = !newJob.empty();   // empty string frees the slot
}

//getters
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

string User::getMedia(int mediaNum) {
	return media[mediaNum];
}

bool User::checkMediaActive(int mediaNum) {
	return currentMedia[mediaNum];
}

//adds a media filename to an open slot
void User::addMedia(string newMedia, int mediaSlot) {
	media[mediaSlot] = newMedia;
	currentMedia[mediaSlot] = !newMedia.empty();   // empty string frees the slot
}
