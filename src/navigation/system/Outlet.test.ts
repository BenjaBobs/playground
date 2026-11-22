import { describe, expect, test } from "bun:test";
import { createRouter } from "./createRouter";
import { resolveElement } from "./createRouter.testing";
import { LinkUrl } from "./LinkUrl";

// Test the new wrapper functionality without React components
describe("Wrapper Routing Integration", () => {
  test("should work with _render functions and parameters", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      dashboard: {
        _render: () => "Dashboard",
        users: {
          _render: () => "Users List",
          ":userId": {
            _render: (params: { userId: string }) =>
              `User Detail: ${params.userId}`,
            edit: {
              _render: (params: { userId: string }) =>
                `Edit User: ${params.userId}`,
            },
            posts: {
              _render: (params: { userId: string }) =>
                `Posts for User: ${params.userId}`,
              ":postId": {
                _render: (params: { userId: string; postId: string }) =>
                  `Post ${params.postId} by User ${params.userId}`,
              },
            },
          },
        },
      },
    });

    // Test basic resolution
    // Act & Assert
    expect(resolveElement(routes, "/dashboard")).toBe("Dashboard");
    expect(resolveElement(routes, "/dashboard/users")).toBe("Users List");
    expect(resolveElement(routes, "/dashboard/users/123")).toBe(
      "User Detail: 123",
    );
    expect(resolveElement(routes, "/dashboard/users/123/edit")).toBe(
      "Edit User: 123",
    );
    expect(resolveElement(routes, "/dashboard/users/123/posts")).toBe(
      "Posts for User: 123",
    );
    expect(resolveElement(routes, "/dashboard/users/123/posts/456")).toBe(
      "Post 456 by User 123",
    );

    // Test link generation
    expect(LinkUrl.unwrap(routes.dashboard._createLink())).toBe("/dashboard");
    expect(LinkUrl.unwrap(routes.dashboard.users._createLink())).toBe(
      "/dashboard/users",
    );
    expect(
      LinkUrl.unwrap(
        routes.dashboard.users[":userId"]._createLink({ userId: "123" }),
      ),
    ).toBe("/dashboard/users/123");
    expect(
      LinkUrl.unwrap(
        routes.dashboard.users[":userId"].posts[":postId"]._createLink({
          userId: "123",
          postId: "456",
        }),
      ),
    ).toBe("/dashboard/users/123/posts/456");
  });

  test("should support wrapper layouts", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      app: {
        _layout: (outlet) => `App Layout: ${outlet}`,
        dashboard: {
          _layout: (outlet) => `Dashboard Sidebar: ${outlet}`,
          users: {
            _render: () => "Users Page",
          },
          settings: {
            _render: () => "Settings Page",
          },
        },
        profile: {
          _render: () => "Profile Page",
        },
      },
    });

    // Test wrapper resolution
    // Act & Assert
    expect(resolveElement(routes, "/app/profile")).toBe(
      "App Layout: Profile Page",
    );
    expect(resolveElement(routes, "/app/dashboard/users")).toBe(
      "App Layout: Dashboard Sidebar: Users Page",
    );
    expect(resolveElement(routes, "/app/dashboard/settings")).toBe(
      "App Layout: Dashboard Sidebar: Settings Page",
    );

    // Test accessing wrapper directly
    expect(resolveElement(routes, "/app/dashboard")).toBe(
      "App Layout: Dashboard Sidebar: null",
    );
  });

  test("should support parameterized wrappers", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      users: {
        _render: () => "Users List",
        ":userId": {
          _layout: (outlet, params: { userId: string }) =>
            `User ${params.userId} Layout: ${outlet}`,
          profile: {
            _render: (params: { userId: string }) =>
              `Profile of ${params.userId}`,
          },
          settings: {
            _render: (params: { userId: string }) =>
              `Settings for ${params.userId}`,
          },
          posts: {
            _layout: (outlet, params: { userId: string }) =>
              `Posts Section for ${params.userId}: ${outlet}`,
            ":postId": {
              _render: (params: { userId: string; postId: string }) =>
                `Post ${params.postId} by ${params.userId}`,
            },
          },
        },
      },
    });

    // Test parameterized wrappers
    // Act & Assert
    expect(resolveElement(routes, "/users/123/profile")).toBe(
      "User 123 Layout: Profile of 123",
    );
    expect(resolveElement(routes, "/users/123/settings")).toBe(
      "User 123 Layout: Settings for 123",
    );

    // Test nested parameterized wrappers
    expect(resolveElement(routes, "/users/123/posts/456")).toBe(
      "User 123 Layout: Posts Section for 123: Post 456 by 123",
    );

    // Test accessing parameterized wrapper directly
    expect(resolveElement(routes, "/users/123")).toBe("User 123 Layout: null");
    expect(resolveElement(routes, "/users/123/posts")).toBe(
      "User 123 Layout: Posts Section for 123: null",
    );
  });

  test("should handle mixed render and renderAsWrapper modes", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      auth: {
        _layout: (outlet) => `Auth Layout: ${outlet}`,
        login: {
          _render: () => "Login Form",
        },
        signup: {
          _render: () => "Signup Form",
        },
      },
      public: {
        _render: () => "Public Page",
        about: {
          _render: () => "About Us",
        },
      },
    });

    // Test wrapper mode
    // Act & Assert
    expect(resolveElement(routes, "/auth/login")).toBe(
      "Auth Layout: Login Form",
    );
    expect(resolveElement(routes, "/auth/signup")).toBe(
      "Auth Layout: Signup Form",
    );

    // Test regular render mode
    expect(resolveElement(routes, "/public")).toBe("Public Page");
    expect(resolveElement(routes, "/public/about")).toBe("About Us");
  });

  test("should handle complex nesting with multiple parameter levels", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "Home",
      orgs: {
        _render: () => "Organizations",
        ":orgId": {
          _layout: (outlet, params: { orgId: string }) =>
            `Org ${params.orgId}: ${outlet}`,
          teams: {
            _render: (params: { orgId: string }) => `Teams in ${params.orgId}`,
            ":teamId": {
              _layout: (
                outlet,
                { orgId, teamId }: { orgId: string; teamId: string },
              ) => `Team ${teamId} in Org ${orgId}: ${outlet}`,
              members: {
                _render: (params: { orgId: string; teamId: string }) =>
                  `Members of team ${params.teamId} in org ${params.orgId}`,
                ":memberId": {
                  _render: (params: {
                    orgId: string;
                    teamId: string;
                    memberId: string;
                  }) =>
                    `Member ${params.memberId} in team ${params.teamId} in org ${params.orgId}`,
                },
              },
            },
          },
        },
      },
    });

    // Test deeply nested parameterized wrappers
    // Act & Assert
    expect(resolveElement(routes, "/orgs/company1/teams")).toBe(
      "Org company1: Teams in company1",
    );
    expect(resolveElement(routes, "/orgs/company1/teams/dev/members")).toBe(
      "Org company1: Team dev in Org company1: Members of team dev in org company1",
    );
    expect(
      resolveElement(routes, "/orgs/company1/teams/dev/members/john"),
    ).toBe(
      "Org company1: Team dev in Org company1: Member john in team dev in org company1",
    );

    // Test link generation with multiple parameters
    expect(
      LinkUrl.unwrap(
        routes.orgs[":orgId"].teams[":teamId"].members[":memberId"]._createLink(
          {
            orgId: "company1",
            teamId: "dev",
            memberId: "john",
          },
        ),
      ),
    ).toBe("/orgs/company1/teams/dev/members/john");
  });
});
