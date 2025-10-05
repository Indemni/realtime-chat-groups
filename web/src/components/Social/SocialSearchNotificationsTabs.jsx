import React, { Component } from "react"
import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import SocialSearch from "./SocialSearch";
import SocialNotifications from "./SocialNotifications";

// As mentioned elsewhere, this is currently just a placeholder.
// All tabs will be updated using the DemoPage as a reference,
// and we will implement the agreed upon logic, DB paths, etc.
// This will also be renamed to GamerProfileTabs.
class SocialSearchNotificationsTabs extends Component {
    constructor(props) {
        super(props);
        this.state = {
            user: undefined,
            userdata: undefined,
        }

        // These are the eventKeys of the tabs for non-new users.
        const tabs = [
            "friends",
            "notifications",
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
                        id="social-search-notifications-tabs"
                        className="mb-2 pb-2"
                        justify
                    >
                        <Tab eventKey="friends" title="Friends & Search" tabClassName="tab-color">
                            <SocialSearch
                                fbsAuth={this.props.fbsAuth}
                                fbsFirestore={this.props.fbsFirestore}
                                user={this.props.user}
                                username={this.props.username}
                                userdata={this.props.userdata}
                                answererData={this.props.answererData}
                                profile={this.props.profile}
                            />
                        </Tab>
                        <Tab
                            eventKey="notifications"
                            title={this.props.unreadCount > 0 ? `My Notifications (${this.props.unreadCount})` : "My Notifications "}
                            tabClassName={this.props.unreadCount > 0 ? "notification-new-message" : "tab-color"}
                        >
                            <SocialNotifications
                                fbsAuth={this.props.fbsAuth}
                                fbsFirestore={this.props.fbsFirestore}
                                user={this.props.user}
                                username={this.props.username}
                                userdata={this.props.userdata}
                                markMessageAsRead={this.props.markMessageAsRead || (() => { })}
                                messages={Array.isArray(this.props.messages) ? this.props.messages : []}
                                unreadCount={Number.isFinite(this.props.unreadCount) ? this.props.unreadCount : 0}
                                hideMessages={this.props.hideMessages}
                                profile={this.props.profile}
                            />
                        </Tab>
                    </Tabs>
                </>
            </>
        );
    }
}

export default SocialSearchNotificationsTabs;