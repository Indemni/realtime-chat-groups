import React, { Component } from "react"
import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import SocialGroups from "./SocialGroups";
import SocialGroupsPlaceholder from "./SocialGroupsPlaceholder";
import SocialGroupsChat from "./SocialGroupsChat";
import SocialGroupsChatPlaceHolder from "./SocialGroupsChatPlaceholder";

class SocialGroupsTabs extends Component {
    constructor(props) {
        super(props);
        this.state = {
            user: undefined,
            userdata: undefined,
        }

        // These are the eventKeys of the tabs for non-new users.
        const tabs = [
            "joined-groups",
            "joined-group-chat",
        ]
        this.state.activeKey = tabs[0]

        // If there is a hash in the URL specifying which tab, go to that tab.
        if (!window.location.hash.empty) {
            const removedHash = window.location.hash.substring(1)
            const index = tabs.findIndex(x => x === removedHash)
            if (index >= 0)
                this.state.activeKey = tabs[index]
        }

        window.addEventListener(
            "hashchange",
            () => {
                const removedHash = window.location.hash.substring(1)
                const index = tabs.findIndex(x => x === removedHash)
                if (index >= 0)
                    this.setState({ activeKey: tabs[index] })
            },
            false,
        );
    }

    render() {
        return (
            <>
                <>
                    <Tabs
                        activeKey={this.state.activeKey}
                        onSelect={(k) => window.location.hash = `#${k}`}
                        transition={false}
                        id="social-group-tabs"
                        className="mb-2 pb-2"
                        justify
                    >
                        <Tab eventKey="joined-groups" title="My Joined Groups" tabClassName="tab-color">
                            {this.props.profile.joinedGroupOne !== -1 && this.props.joinedGroupOne
                                ?
                                <SocialGroups
                                    fbsAuth={this.props.fbsAuth}
                                    fbsFirestore={this.props.fbsFirestore}
                                    user={this.props.user}
                                    username={this.props.username}
                                    userdata={this.props.userdata}
                                    answererData={this.props.answererData}
                                    profile={this.props.profile}
                                    joinedGroupOne={this.props.joinedGroupOne}
                                    joinedGroupOneMessages={this.props.joinedGroupOneMessages}
                                    joinedGroupOneMembers={this.props.joinedGroupOneMembers}
                                    disableGroupChat={this.props.disableGroupChat}
                                    couldNotFindGroup={this.props.couldNotFindGroup}
                                    joinedGroupOneNumber={this.props.joinedGroupOneNumber}
                                />
                                :
                                <SocialGroupsPlaceholder
                                    fbsAuth={this.props.fbsAuth}
                                    fbsFirestore={this.props.fbsFirestore}
                                    user={this.props.user}
                                    username={this.props.username}
                                    userdata={this.props.userdata}
                                    answererData={this.props.answererData}
                                    profile={this.props.profile}
                                    disableGroupChat={this.props.disableGroupChat}
                                    couldNotFindGroup={this.props.couldNotFindGroup}
                                    joinedGroupOneNumber={this.props.joinedGroupOneNumber}
                                    joinedGroupOne={this.props.joinedGroupOne}
                                />
                            }
                        </Tab>
                        <Tab
                            eventKey="joined-group-chat"
                            title="My Group's Chat"
                            tabClassName="tab-color"
                        >
                            {this.props.profile.joinedGroupOne !== -1 && this.props.joinedGroupOne
                                ?
                                <SocialGroupsChat
                                    fbsAuth={this.props.fbsAuth}
                                    fbsFirestore={this.props.fbsFirestore}
                                    user={this.props.user}
                                    username={this.props.username}
                                    userdata={this.props.userdata}
                                    messages={this.props.messages}
                                    unreadCount={this.props.unreadCount}
                                    gamerIsLive={this.props.gamerIsLive}
                                    queue={this.props.queue}
                                    queueLength={this.props.queueLength}
                                    updatedQueueLength={this.props.updatedQueueLength}
                                    playAudio={this.props.playAudio}
                                    chatStarted={this.props.chatStarted}
                                    profile={this.props.profile}
                                    joinedGroupOne={this.props.joinedGroupOne}
                                    joinedGroupOneNumber={this.props.joinedGroupOneNumber}
                                    joinedGroupOneMessages={this.props.joinedGroupOneMessages}
                                    joinedGroupOneMembers={this.props.joinedGroupOneMembers}
                                    disableGroupChat={this.props.disableGroupChat}
                                    couldNotFindGroup={this.props.couldNotFindGroup}
                                />
                                :
                                <SocialGroupsChatPlaceHolder
                                    fbsAuth={this.props.fbsAuth}
                                    fbsFirestore={this.props.fbsFirestore}
                                    user={this.props.user}
                                    username={this.props.username}
                                    userdata={this.props.userdata}
                                    messages={this.props.messages}
                                    unreadCount={this.props.unreadCount}
                                    gamerIsLive={this.props.gamerIsLive}
                                    queue={this.props.queue}
                                    queueLength={this.props.queueLength}
                                    updatedQueueLength={this.props.updatedQueueLength}
                                    playAudio={this.props.playAudio}
                                    chatStarted={this.props.chatStarted}
                                    profile={this.props.profile}
                                    joinedGroupOne={this.props.joinedGroupOne}
                                    joinedGroupOneMessages={this.props.joinedGroupOneMessages}
                                    joinedGroupOneMembers={this.props.joinedGroupOneMembers}
                                    disableGroupChat={this.props.disableGroupChat}
                                    couldNotFindGroup={this.props.couldNotFindGroup}
                                    joinedGroupOneNumber={this.props.joinedGroupOneNumber}
                                />
                            }
                        </Tab>
                    </Tabs>
                </>
            </>
        );
    }
}

export default SocialGroupsTabs;