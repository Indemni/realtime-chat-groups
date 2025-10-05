import {
    collection,
    collectionGroup,
    doc,
    documentId,
    getCountFromServer,
    getDoc,
    getDocs,
    onSnapshot,
    query,
    runTransaction,
    setDoc,
    Timestamp,
    updateDoc,
    where,
    arrayUnion,
    serverTimestamp,
} from "firebase/firestore";

import { signOut } from "firebase/auth";

export const CF_BASE = import.meta.env.DEV ? "http://localhost:5001/demo-chat/us-central1" : "";

export async function callAuthorisedPostCloudFunction(fbsAuth, functionName, body) {
    if (typeof functionName !== "string" || !functionName.length) return undefined;
    const idToken = await fbsAuth.currentUser.getIdToken(/* forceRefresh */ true)
    const response = await fetch(`https://${functionName.toLowerCase()}-cuw3q2hq5q-uc.a.run.app`, {
        method: "post",
        headers: {
            "Accept": "application/json",
            "Content-Type": "application/json",
            // Custom auth header required to authorize call.
            "Authorization": `ID ${idToken}`,
        },

        // Serialize request body as JSON, as specified by Content-Type header.
        body: JSON.stringify(body)
    })
    return response;
}

// Meant to be used like "logout = logout;" as a member function of a class, pretty much.
/// @see setUser
export function logout() {
    // If not logged in, don't try to log out.
    if (this.state.user === undefined) return;

    signOut(this.props.fbsAuth)
        .then(() => {
            this.setState({
                user: undefined,
                readonlyUserdata: undefined,
                writableUserdata: undefined,
                hiddenWritableUserdata: undefined
            }, () => {
                console.log("Logged out!")
            })
        })
        .catch((error) => {
            // TODO: What do we do if signing out fails?
            console.error("Could not sign out!")
            console.error(`FIREBASEAUTH (${error.code}): ${error.message}`)
            console.error(error)
        })
}

// Meant to be used like "setUser = setUser;" as a member function of a class, pretty much.
/// @see logout
export async function setUser(newUser) {
    return new Promise(async resolve => {
        // Somewhat validate new user
        if (typeof newUser !== "object" || typeof newUser.uid === "undefined") resolve(false);

        const userReadonlyQuery = query(
            collectionGroup(this.props.fbsFirestore, "Readonly"),
            where("uid", "==", newUser.uid)
        );

        // * In here we detect the false sign-up sign in thing, where the user is authed, but
        // they do not have an account.
        const userReadonlySnapshots = await getDocs(userReadonlyQuery);
        if (userReadonlySnapshots.empty) {
            console.error(`Login failed: Could not find user in database with uid == ${newUser.uid}`)
            resolve(false)
            window.location.href = '/#sign-up';
            return;
        }
        const userReadonlySnapshot = userReadonlySnapshots.docs[0]
        if (!await userReadonlySnapshot.exists()) {
            console.error(`Login failed: Could not find user in database with uid == ${newUser.uid}`)
            resolve(false)
            return;
        }

        const userReadonlyData = userReadonlySnapshot.data()

        const userNumber = userReadonlyData.userNumber
        const userNumberString = `${userNumber}`

        const userWritableSnapshot = await getDoc(doc(this.props.fbsFirestore, "Users", userNumberString, "PublicReadonlyPrivateWritable", "0"));
        const userWritableData = userWritableSnapshot.data();

        const userHiddenSnapshot = await getDoc(doc(this.props.fbsFirestore, "Users", userNumberString, "PublicHiddenPrivateWritable", "0", "Inbox", "0"));
        const userHiddenData = userHiddenSnapshot.data();

        this.setState({
            user: newUser,                          // Firebase Authentication user object
            readonlyUserdata: userReadonlyData,     // /Users/<userNumber>/Readonly/0
            writableUserdata: userWritableData,     // /Users/<userNumber>/PublicReadonlyPrivateWritable/0
            hiddenWritableUserdata: userHiddenData, // /Users/<userNumber>/PublicHiddenPrivateWritable/0
        }, () => {
            resolve(true)
        })
    })
}

// Listen to changes in the Firestore collection where messages are
// Snapshots Inbox, then filters out messages that the current user sent to not be displayed,
// ... then we save filteredOutMessages to be pushed back in markMessageAsRead so the array is updated properly in Firestore,
// ... then we sort by newest message on top, check for amount of unread messages, and finally set states to track these variables.
// To be used like, "setUpMessageListener = setUpMessageListener;" as a member function of a class.
export function setUpMessageListener() {
    const currentUser = this.state.readonlyUserdata.username;
    const InboxDocRef = doc(this.props.fbsFirestore, "Users", `${this.state.readonlyUserdata.userNumber}`, "PublicHiddenPrivateWritable", "0", "Inbox", "0");
    const unsubscribe = onSnapshot(InboxDocRef, (doc) => {
        if (doc.exists()) {
            const messages = doc.data().messages || [];
            // Applies the filter to messages where toName matches the current user's name
            const userMessages = messages.filter((message) => message.toName === currentUser);
            // Saves filtered out messages in state to be updated in markMessageAsRead
            const filteredOutMessages = messages.filter((message) => message.toName !== currentUser);
            this.setState({ filteredOutMessages });
            userMessages.sort((a, b) => b.timeSent - a.timeSent);
            // Counts the number of unread messages.
            const unreadCount = userMessages.filter((message) => !message.read).length;
            // Checks privacy settings & removes unreadCount if the user has any
            if (doc.data().receiveMessages === false) {
                this.setState({unreadCount: null, messages: userMessages, hideMessages: true })
            }
            // If no privacy settings - sets default unreadCount
            else {
                this.setState({ unreadCount, messages: userMessages  })
            }
            console.log("Sorted Message Data, and, Unread Count", userMessages, unreadCount);
        }
    });
    this.unsubscribeMessageListener = unsubscribe;
}

// Function to handle marking a message as read
export async function markMessageAsRead(index) {
    const { messages, filteredOutMessages } = this.state;

    // Handles invalid index
    if (index < 0 || index >= messages.length) return;
    const message = messages[index];

    // Only update if the message is unread
    if (!message.read) {
        const messageDoc = doc(this.props.fbsFirestore, "Users", `${this.state.readonlyUserdata.userNumber}`, "PublicHiddenPrivateWritable", "0", "Inbox", "0");
        const messageDocRef = await getDoc(messageDoc)
        try {
            // Update the onClicked message as read by modifying only the "read" field
            const updatedMessages = [...messages];
            updatedMessages[index].read = true;
            console.log("Before update:", updatedMessages);

            // Add the filtered out messages to updatedMessages
            updatedMessages.push(...filteredOutMessages);
            console.log("Filtered Messages:", filteredOutMessages);
            await updateDoc(messageDoc, {
                messages: updatedMessages
            });
            console.log("After update:", updatedMessages);
        } catch (error) {
            console.error("Error marking message as read:", error);
        }
    }
}

// Function that checks dates, updates firebase accordingly if it is a new date for the user
// when they sign in, and passes a return back to to the component that called it for state management.
// TODO: This will need to be updated as months change and logic needed changes.
export async function updateSignInDate(firestore, userNumber) {
    console.log("Sign In Updates Initiated");
    const userRef = doc(firestore, "Users", `${userNumber}`, "PublicReadonlyPrivateWritable", "0");

    const transactionResult = await runTransaction(firestore, async (transaction) => {
        const userDoc = await transaction.get(userRef);
        if (!userDoc.exists()) {
            throw "Document does not exist!";
        }

        const userData = userDoc.data();
        const lastSignInDate = userData.lastSignInDate ? new Date(userData.lastSignInDate.seconds * 1000) : null;
        const now = new Date();
        const isNewDay = !lastSignInDate || lastSignInDate.getDate() !== now.getDate() ||
                         lastSignInDate.getMonth() !== now.getMonth() || lastSignInDate.getFullYear() !== now.getFullYear();
        const isNewMonth = !lastSignInDate || lastSignInDate.getMonth() !== now.getMonth();

        const updates = {};

        // Update lastSignInDate only if it's a new day or doesn't exist
        if (isNewDay) {
            updates.lastSignInDate = serverTimestamp();
            updates.activeDays = (userData.activeDays || 0) + 1;
            
            if (isNewMonth) {
                updates.activeMonths = (userData.activeMonths || 0) + 1;
            }
            
            // Handling specific month activity
            if (now.getFullYear() === 2024) {
                if (now.getMonth() === 5) { // June 2024
                    updates.activeJune24 = (userData.activeJune24 || 0) + 1;
                }
                if (now.getMonth() === 6) { // July 2024
                    updates.activeJuly24 = (userData.activeJuly24 || 0) + 1;
                }
            }
        }

        // Apply updates if there are any
        if (Object.keys(updates).length > 0) {
            transaction.update(userRef, updates);
        }

        console.log("Sign In Updates Completed");
    });

    return transactionResult;
}

// This is very similar to the above function, but is currently only called in SocialPage & children when a user sends a message.
export async function updateMessagesDateAndCount(fbsAuth, firestore, userNumber, recipientUser) {
    console.log("Message Updates Initiated")
    const userRef = doc(firestore, "Users", `${userNumber}`, "PublicReadonlyPrivateWritable", "0");
    const userDoc = await getDoc(userRef);

    if (!userDoc.exists()) {
        throw new Error("Document does not exist!");
    }

    const userData = userDoc.data();
    const lastMessageDate = userData.lastMessageDate ? new Date(userData.lastMessageDate.seconds * 1000) : null;
    const now = new Date();

    // Check if it's a new day for messaging
    const isNewDayForMessage = !lastMessageDate || lastMessageDate.getDate() !== now.getDate() ||
        lastMessageDate.getMonth() !== now.getMonth() || lastMessageDate.getFullYear() !== now.getFullYear();

    const updates = {
        totalMessages: (userData.totalMessages || 0) + 1 // Always increment totalMessages
    };

    if (isNewDayForMessage) {
        updates.lastMessageDate = serverTimestamp(); // Update or initialize lastMessageDate
        updates.daysSentMessages = (userData.daysSentMessages || 0) + 1; // Initialize if not exist, increment if new day
    }

    // Perform the update with the assembled updates object
    await updateDoc(userRef, updates);

    console.log("Message Updates Completed")

    // Finally call the cloud function to notify the other user that someone has sent them a message.
    // Calls sendNotificationEmail cloud function in index.js in the functions folder.
    // Logic and context is within that file - be sure to reference to know what to pass here.
    // const idToken = await fbsAuth.currentUser.getIdToken(/* forceRefresh */ true);
    // const response = await fetch("https://sendnotificationemail-cuw3q2hq5q-uc.a.run.app", {
    //     method: "post",
    //     headers: {
    //         "Accept": "application/json",
    //         "Content-Type": "application/json",
    //         // Custom auth header required to authorize call.
    //         "Authorization": `ID ${idToken}`,
    //     },
    //     // Serialize request body as JSON, as specified by Content-Type header.
    //     body: JSON.stringify({
    //         userToNumber: undefined,
    //         userJoinedUsername: undefined,
    //         totalGroupMembers: undefined,
    //         groupJoined: false,
    //         messageSent: true,
    //         userSubject: "Someone Just Sent You a Message!",
    //         toUsername: recipientUser,
    //     })
    // })
    // if (response.ok) {
    //     console.log("User Notified you sent them a message.", response.status);
    // } else {
    //     console.error(`Error ${response.status}: ${response.statusText}`);
    // }
}

export async function alterPostData(
    inTheUniversityProgram,
    fbsFirestore,
    userNumber,
    username,
    gameNumber,
    updatedFields,
    previousFields,
    previousGameNumber,
    updatePeopleArray,
    newPost,
    joinGroupDiscord,
    joinGroupPlatform,
    joinGroupPlatformUsername,
    updateInterestsAndBackground
    ) {
        console.log("Profile & Post Function Started");

        // Constructs the Firestore update object dynamically based on object fields passed.
        const firestoreUpdateObject = {};
        Object.keys(updatedFields).forEach(key => {
            firestoreUpdateObject[key] = updatedFields[key];
        });

        // If updateInterestsAndBackground is true, update only the user document and return
        if (updateInterestsAndBackground) {
            const userDocRef = doc(fbsFirestore, "Users", `${userNumber}`, "PublicReadonlyPrivateWritable", "0");
            await updateDoc(userDocRef, firestoreUpdateObject);
            console.log("Interests and Background Updated");
            return;
        }

        // Updates Users/<USER_ID>/PublicReadonlyPrivateWritable/0.<fieldName>
        const userDocRef = doc(fbsFirestore, "Users", `${userNumber}`, "PublicReadonlyPrivateWritable", "0");
        await updateDoc(userDocRef, firestoreUpdateObject);
        console.log("Profile Updated");

        const newGroupMember = {
            joinedAt: new Date(),
            userNumber,
            username,
            joinGroupDiscord,
            joinGroupPlatform,
            joinGroupPlatformUsername,
        };

        // Function to remove LFG Post from the previous game's people array
        const removeLFGPostFromPreviousGame = async () => {
            const prevGameDocRef = doc(fbsFirestore, "Games", `${previousGameNumber}`);
            await runTransaction(fbsFirestore, async (transaction) => {
                const prevGameDoc = await transaction.get(prevGameDocRef);
                let prevGamePeople = prevGameDoc.data().people;
                const userIndex = prevGamePeople.findIndex(person => person.userNumber === userNumber);
                if (userIndex !== -1) {
                    prevGamePeople.splice(userIndex, 1); // Remove the user object
                    transaction.update(prevGameDocRef, { people: prevGamePeople });
                    console.log("Previous LFG Post Removed From", previousGameNumber);
                } else {
                    console.log("Could not find or update previous LFG Post");
                }
            });
        };

        // Function to update LFG Post in the current game's people array
        const updateLFGPostInCurrentGame = async () => {
            const gameDocRef = doc(fbsFirestore, "Games", `${gameNumber}`);
            await runTransaction(fbsFirestore, async (transaction) => {
                console.log("LFG Post Update Started");
                const gameDoc = await transaction.get(gameDocRef);
                let newPeople = gameDoc.data().people;

                // Finds the index of the object corresponding to the userNumber
                const userIndex = newPeople.findIndex(person => person.userNumber === userNumber);
                if (userIndex !== -1) {
                    // Updates the fields within the found object
                    console.log("Post Found ... Updating Post.");
                    Object.keys(firestoreUpdateObject).forEach(key => {
                        newPeople[userIndex][key] = firestoreUpdateObject[key];
                    });
                } else {
                    // If the user hasn't already posted in this game, push
                    // the needed user data object, but replace the fields
                    // that match the newly edited fields passed in updatedFields.
                    console.log("Could Not Locate Post ... Adding New Post.");
                    const userDocSnapshot = await getDoc(userDocRef);
                    if (userDocSnapshot.exists()) {
                        const userData = userDocSnapshot.data();
                        // Create a new object with fields from the user doc
                        const newUserObject = {
                            groupMembers: [newGroupMember], // Ensure groupMembers is an array with the new member
                            username,
                            userNumber,
                            isLFG: true,
                            postTime: userData.postTime,
                            weeklyPlaytime: userData.weeklyPlaytime,
                            occupation: userData.occupation,
                            looking_time: userData.looking_time,
                            language: userData.language,
                            location: userData.location,
                            looking_age: userData.looking_age,
                            looking_comms: userData.looking_comms,
                            looking_education: userData.looking_education,
                            looking_gameImagePath: userData.looking_gameImagePath,
                            looking_gameName: userData.looking_gameName,
                            looking_game_id: userData.looking_game_id,
                            looking_gender: userData.looking_gender,
                            looking_language: userData.looking_language,
                            looking_message: userData.looking_message,
                            looking_needed: userData.looking_needed,
                            looking_needed_number: userData.looking_needed_number,
                            looking_objective: userData.looking_objective,
                            looking_objective_flexRequire: userData.looking_objective_flexRequire,
                            looking_platform: userData.looking_platform,
                            looking_session: userData.looking_session,
                            looking_session_flexRequire: userData.looking_session_flexRequire,
                            looking_skill: userData.looking_skill,
                            looking_start: userData.looking_start,
                            noobTotal: userData.noobTotal,
                            ggTotal: userData.ggTotal,
                            ggNoobTotal: userData.ggNoobTotal,
                            gender: userData.gender,
                            education: userData.education,
                            age: userData.age,
                            ...firestoreUpdateObject // Replaces fields with new values passed in updatedFields.
                        };
                        newPeople.push(newUserObject);

                        // Update GroupChats collection
                        const groupChatRef = doc(fbsFirestore, "GroupChats", `${userNumber}`);
                        await updateDoc(groupChatRef, {
                            gameName: userData.looking_gameName,
                            gameNumber: userData.looking_game_id,
                            createdAt: userData.postTime,
                            isLFG: true,
                            messages: [],
                            groupMembers: [newGroupMember]
                        });
                        console.log("Group Chat Updated!");
                    }
                }

                // Update the people array in Firestore
                transaction.update(gameDocRef, { people: newPeople });
                console.log("LFG Post Updated!");
            });
        };

        // If inTheUniversityProgram is true, also update the UniversityProgram collection
        const updateUniversityProgram = async () => {
            const universityDocRef = doc(fbsFirestore, "UniversityProgram", "Notre Dame Video Game Club", "UniversityLFG", "0");

            await runTransaction(fbsFirestore, async (transaction) => {
                const universityDoc = await transaction.get(universityDocRef);
                let newUniversityPeople = universityDoc.data().people || [];

                // Remove LFG Post from the previous game's people array in UniversityProgram
                if (previousGameNumber !== gameNumber && updatePeopleArray) {
                    const prevUniversityPeople = universityDoc.data().people || [];
                    const userIndex = prevUniversityPeople.findIndex(person => person.userNumber === userNumber);
                    if (userIndex !== -1) {
                        prevUniversityPeople.splice(userIndex, 1); // Remove the user object
                        transaction.update(universityDocRef, { people: prevUniversityPeople });
                        console.log("Previous University LFG Post Removed");
                    } else {
                        console.log("Could not find or update previous University LFG Post");
                    }
                }

                // Finds the index of the object corresponding to the userNumber
                const userIndex = newUniversityPeople.findIndex(person => person.userNumber === userNumber);
                if (userIndex !== -1) {
                    // Updates the fields within the found object
                    console.log("University Post Found ... Updating Post.");
                    Object.keys(firestoreUpdateObject).forEach(key => {
                        newUniversityPeople[userIndex][key] = firestoreUpdateObject[key];
                    });
                } else {
                    // If the user hasn't already posted in this game, push
                    // the needed user data object, but replace the fields
                    // that match the newly edited fields passed in updatedFields.
                    console.log("Could Not Locate University Post ... Adding New Post.");
                    const userDocSnapshot = await getDoc(userDocRef);
                    if (userDocSnapshot.exists()) {
                        const userData = userDocSnapshot.data();
                        // Create a new object with fields from the user doc
                        const newUserObject = {
                            groupMembers: [newGroupMember], // Ensure groupMembers is an array with the new member
                            username,
                            userNumber,
                            isLFG: true,
                            realName: userData.realName ? userData.realName : "",
                            postTime: userData.postTime,
                            weeklyPlaytime: userData.weeklyPlaytime,
                            occupation: userData.occupation,
                            looking_time: userData.looking_time,
                            language: userData.language,
                            location: userData.location,
                            looking_age: userData.looking_age,
                            looking_comms: userData.looking_comms,
                            looking_education: userData.looking_education,
                            looking_gameImagePath: userData.looking_gameImagePath,
                            looking_gameName: userData.looking_gameName,
                            looking_game_id: userData.looking_game_id,
                            looking_gender: userData.looking_gender,
                            looking_language: userData.looking_language,
                            looking_message: userData.looking_message,
                            looking_needed: userData.looking_needed,
                            looking_needed_number: userData.looking_needed_number,
                            looking_objective: userData.looking_objective,
                            looking_objective_flexRequire: userData.looking_objective_flexRequire,
                            looking_platform: userData.looking_platform,
                            looking_session: userData.looking_session,
                            looking_session_flexRequire: userData.looking_session_flexRequire,
                            looking_skill: userData.looking_skill,
                            looking_start: userData.looking_start,
                            noobTotal: userData.noobTotal,
                            ggTotal: userData.ggTotal,
                            ggNoobTotal: userData.ggNoobTotal,
                            gender: userData.gender,
                            education: userData.education,
                            age: userData.age,
                            ...firestoreUpdateObject // Replaces fields with new values passed in updatedFields.
                        };
                        newUniversityPeople.push(newUserObject);

                        // Update GroupChats collection
                        const groupChatRef = doc(fbsFirestore, "GroupChats", `${userNumber}`);
                        await updateDoc(groupChatRef, {
                            gameName: userData.looking_gameName,
                            gameNumber: userData.looking_game_id,
                            createdAt: userData.postTime,
                            isLFG: true,
                            messages: [],
                            groupMembers: [newGroupMember]
                        });
                        console.log("University Group Chat Updated!");
                    }
                }

                // Update the people array in Firestore
                transaction.update(universityDocRef, { people: newUniversityPeople });
                console.log("University LFG Post Updated!");
            });
        };

        // Execute the removal from the previous game's people array
        if (previousGameNumber !== gameNumber && updatePeopleArray) {
            await removeLFGPostFromPreviousGame();
            if (inTheUniversityProgram === true) {
                await updateUniversityProgram();
            }
        }

        // Execute the update to the current game's people array
        if (updatePeopleArray || newPost) {
            await updateLFGPostInCurrentGame();
            if (inTheUniversityProgram === true) {
                await updateUniversityProgram();
            }
        }

        console.log("Profile & Post Function Finished!");
}

export async function removePostData(inTheUniversityProgram, fbsFirestore, userNumber, gameNumber) {
    console.log("Remove Post Function Started");

    const gameDocRef = doc(fbsFirestore, "Games", `${gameNumber}`);
    const userDocRef = doc(fbsFirestore, "Users", `${userNumber}`, "PublicReadonlyPrivateWritable", "0");
    const groupChatRef = doc(fbsFirestore, "GroupChats", `${userNumber}`);
    const universityDocRef = doc(fbsFirestore, "UniversityProgram", "Notre Dame Video Game Club", "UniversityLFG", "0");

    await runTransaction(fbsFirestore, async (transaction) => {
        console.log("Transaction started to remove post from game");

        const gameDoc = await transaction.get(gameDocRef);
        let newPeople = gameDoc.data().people;
        const userIndex = newPeople.findIndex(person => person.userNumber === userNumber);

        let universityPeople = [];
        if (inTheUniversityProgram) {
            const universityDoc = await transaction.get(universityDocRef);
            if (universityDoc.exists()) {
                universityPeople = universityDoc.data().people || [];
            }
        }

        if (userIndex !== -1) {
            newPeople.splice(userIndex, 1);
            transaction.update(gameDocRef, { people: newPeople });
            console.log("User's LFG Post Removed From Game:", gameNumber);
        } else {
            console.log("Could not find or remove user's LFG Post from game:", gameNumber);
        }

        transaction.update(userDocRef, { isLFG: false });

        transaction.update(groupChatRef, {
            groupMembers: [],
            messages: [],
            isLFG: false
        });

        if (inTheUniversityProgram) {
            const universityUserIndex = universityPeople.findIndex(person => person.userNumber === userNumber);
            if (universityUserIndex !== -1) {
                universityPeople.splice(universityUserIndex, 1);
                transaction.update(universityDocRef, { people: universityPeople });
                console.log("User's LFG Post Removed From University Program:", gameNumber);
            } else {
                console.log("Could not find or remove user's LFG Post from University Program:", gameNumber);
            }
        }
    });

    console.log("User's isLFG field and Group Chat updated");
    console.log("Remove Post Function Finished!");
}

export async function leaveGroupAlterData(inTheUniversityProgram, fbsFirestore, userNumber, gameNumber, groupNumber) {
    console.log("Leave Group Function Started");

    const gameDocRef = doc(fbsFirestore, "Games", `${gameNumber}`);
    const userDocRef = doc(fbsFirestore, "Users", `${userNumber}`, "PublicReadonlyPrivateWritable", "0");
    const groupChatRef = doc(fbsFirestore, "GroupChats", `${groupNumber}`);
    const universityDocRef = doc(fbsFirestore, "UniversityProgram", "Notre Dame Video Game Club", "UniversityLFG", "0");

    await runTransaction(fbsFirestore, async (transaction) => {
        console.log("Transaction started for leaving group");

        const gameDoc = await transaction.get(gameDocRef);
        const groupChatDoc = await transaction.get(groupChatRef);

        let gamePeople = gameDoc.data().people;
        let chatMembers = groupChatDoc.data().groupMembers;

        let universityPeople = [];
        if (inTheUniversityProgram) {
            const universityDoc = await transaction.get(universityDocRef);
            if (universityDoc.exists()) {
                universityPeople = universityDoc.data().people || [];
            }
        }

        gamePeople = gamePeople.map(person => {
            if (person.groupMembers.some(member => member.userNumber === userNumber)) {
                const updatedGroupMembers = person.groupMembers.filter(member => member.userNumber !== userNumber);
                return { ...person, groupMembers: updatedGroupMembers };
            }
            return person;
        });

        transaction.update(gameDocRef, { people: gamePeople });
        console.log("User removed from game group members:", gameNumber);

        const chatMemberIndex = chatMembers.findIndex(member => member.userNumber === userNumber);
        if (chatMemberIndex !== -1) {
            chatMembers.splice(chatMemberIndex, 1);
            transaction.update(groupChatRef, { groupMembers: chatMembers });
            console.log("User removed from group chat members:", groupNumber);
        } else {
            console.log("User not found in group chat members");
        }

        transaction.update(userDocRef, {
            isInOtherGroups: false,
            joinedGroupOne: -1,
            joinedGroupOneGameNumber: -1,
        });

        if (inTheUniversityProgram) {
            universityPeople = universityPeople.map(person => {
                if (person.groupMembers.some(member => member.userNumber === userNumber)) {
                    const updatedGroupMembers = person.groupMembers.filter(member => member.userNumber !== userNumber);
                    return { ...person, groupMembers: updatedGroupMembers };
                }
                return person;
            });

            transaction.update(universityDocRef, { people: universityPeople });
            console.log("User removed from University Program group members:", gameNumber);
        }
    });

    console.log("User's group status updated");
    console.log("Leave Group Function Finished!");
}

export async function removeUserFromGroup(inTheUniversityProgram, fbsFirestore, fbsAuth, currentUserNumber, groupMember, gameNumber) {
    console.log("Remove User from Group Function Started");

    const groupChatRef = doc(fbsFirestore, "GroupChats", `${currentUserNumber}`);
    const gameDocRef = doc(fbsFirestore, "Games", `${gameNumber}`);
    const universityDocRef = doc(fbsFirestore, "UniversityProgram", "Notre Dame Video Game Club", "UniversityLFG", "0");

    try {
        const groupChatDoc = await getDoc(groupChatRef);
        if (groupChatDoc.exists()) {
            const groupChatData = groupChatDoc.data();
            const updatedGroupMembers = groupChatData.groupMembers.filter(member => member.userNumber !== groupMember.userNumber);
            await updateDoc(groupChatRef, { groupMembers: updatedGroupMembers });
            console.log("User removed from current user's group chat document.");
        } else {
            console.log("No such document in group chat!");
        }

        await runTransaction(fbsFirestore, async (transaction) => {
            const gameDoc = await transaction.get(gameDocRef);
            if (!gameDoc.exists()) {
                throw new Error("Game document does not exist!");
            }

            let newPeople = gameDoc.data().people;
            newPeople = newPeople.map(person => {
                if (person.groupMembers.some(member => member.userNumber === groupMember.userNumber)) {
                    const updatedGroupMembers = person.groupMembers.filter(member => member.userNumber !== groupMember.userNumber);
                    return { ...person, groupMembers: updatedGroupMembers };
                }
                return person;
            });

            newPeople = newPeople.filter(person => person.groupMembers.length > 0);
            transaction.update(gameDocRef, { people: newPeople });
            console.log("User removed from game's groupMembers array.");

            if (inTheUniversityProgram) {
                const universityDoc = await transaction.get(universityDocRef);
                if (!universityDoc.exists()) {
                    throw new Error("University document does not exist!");
                }

                let universityPeople = universityDoc.data().people;
                universityPeople = universityPeople.map(person => {
                    if (person.groupMembers.some(member => member.userNumber === groupMember.userNumber)) {
                        const updatedGroupMembers = person.groupMembers.filter(member => member.userNumber !== groupMember.userNumber);
                        return { ...person, groupMembers: updatedGroupMembers };
                    }
                    return person;
                });

                universityPeople = universityPeople.filter(person => person.groupMembers.length > 0);
                transaction.update(universityDocRef, { people: universityPeople });
                console.log("User removed from university's groupMembers array.");
            }
        });

        const idToken = await fbsAuth.currentUser.getIdToken(true);
        const response = await fetch("https://removeUserFromLFG-cuw3q2hq5q-uc.a.run.app", {
            method: "post",
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Authorization": `ID ${idToken}`,
            },
            body: JSON.stringify({
                otherUserNumber: groupMember.userNumber,
            })
        });

        if (response.ok) {
            console.log("Other User's Doc Updated", response.status);
        } else {
            window.alert(`Error ${response.status}: ${response.statusText}`);
        }

    } catch (error) {
        console.error("Error removing user: ", error);
    }
}